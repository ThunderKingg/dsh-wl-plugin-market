/**
 * Host-side deletion for one user-selected Session.
 *
 * DSH intentionally has no Session deletion API: persistence is append-only and
 * the Workspace registry keeps archive and pin sets. This operation therefore
 * composes the existing lifecycle seams in the safest order available:
 * stop work -> dispose a live Agent through its own lifecycle effect -> delete
 * the dedicated JSONL Session directory -> prune Workspace/pin/archive state.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

const SAFE_SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/
const EFFECT_META = Symbol.for('cordis.effect')
const STOP_TIMEOUT_MS = 20_000
const STOP_POLL_MS = 100

/** A failure with a stable code and HTTP status for the local Client bridge. */
export class SessionDeleteError extends Error {
  /**
   * @param {string} code - stable machine-readable failure code.
   * @param {string} message - diagnostic text kept on the Host.
   * @param {number} status - HTTP status used by the local bridge.
   */
  constructor(code, message, status = 500) {
    super(message)
    this.name = 'SessionDeleteError'
    this.code = code
    this.status = status
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function assertSessionId(value) {
  if (typeof value !== 'string' || !SAFE_SESSION_ID.test(value)) {
    throw new SessionDeleteError('INVALID_SESSION_ID', 'invalid session identifier', 400)
  }
  return value
}

function logWarning(ctx, message) {
  try {
    ctx.logger?.warn?.(message)
  } catch {
    // Logging must never change the outcome of a deletion.
  }
}

async function waitAtMost(promise, ms, code, message) {
  let timer
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new SessionDeleteError(code, message, 409)), Math.max(1, ms))
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Stop every advertised family of work and wait for it to leave the activity
 * snapshot. Stopping is also relevant to a cold Session with active reminders.
 */
async function stopAndDrainWork(ctx, sessionId, agent) {
  try {
    await ctx.parallel('workspace/session-stop', { sessionId })
  } catch (error) {
    logWarning(ctx, `dsh-wl-session-delete: workspace/session-stop reported: ${String(error)}`)
  }
  const deadline = Date.now() + STOP_TIMEOUT_MS
  if (agent !== undefined) {
    await waitAtMost(
      agent.whenIdle(),
      Math.max(1, deadline - Date.now()),
      'SESSION_ACTIVE',
      'the session agent did not become idle',
    )
  }
  for (;;) {
    const activity = await ctx.waterfall('workspace/session-activity', { sessionId }, async () => [])
    if (!Array.isArray(activity) || activity.length === 0) return
    const remaining = deadline - Date.now()
    if (remaining <= 0) {
      throw new SessionDeleteError('SESSION_ACTIVE', 'the session still reports active work', 409)
    }
    await sleep(Math.min(STOP_POLL_MS, remaining))
  }
}

/**
 * Find the exact Agent lifecycle effect registered by dsh-agent-loop on a Host
 * service fiber. Calling that existing Cordis disposer runs DSH's normal
 * teardown (cancel, idle drain, scope unwind, Session-data close, detach from
 * both registries), instead of mutating private Session state by hand.
 */
function findAgentLifecycleDisposer(ctx, sessionId) {
  const wanted = `agentLoop.lifecycle(${sessionId})`
  const store = ctx.reflect?.store
  if (store === undefined || store === null) return undefined
  const seenFibers = new Set()
  for (const key of Reflect.ownKeys(store)) {
    const impl = store[key]
    const fiber = impl?.ctx?.fiber
    if (fiber === undefined || fiber === null || seenFibers.has(fiber)) continue
    seenFibers.add(fiber)
    let disposables
    try {
      disposables = fiber._disposables
    } catch {
      continue
    }
    if (disposables === undefined || disposables === null) continue
    for (const dispose of disposables) {
      if (typeof dispose !== 'function') continue
      let label
      try {
        label = dispose[EFFECT_META]?.label
      } catch {
        continue
      }
      if (label === wanted) return dispose
    }
  }
  return undefined
}

async function disposeLiveAgent(ctx, sessionId, agent) {
  const dispose = findAgentLifecycleDisposer(ctx, sessionId)
  if (dispose === undefined) {
    throw new SessionDeleteError(
      'TEARDOWN_UNAVAILABLE',
      'no safe lifecycle disposer was found for the live agent; restart DeepSeek Harness before deleting this session',
      409,
    )
  }
  await dispose()
  const agents = ctx.get('agents')
  const sessions = ctx.get('sessions')
  if (agents?.get(sessionId) !== undefined || sessions?.get(sessionId) !== undefined) {
    throw new SessionDeleteError(
      'TEARDOWN_FAILED',
      'the live agent or session remained registered after teardown',
      500,
    )
  }
  logWarning(ctx, `dsh-wl-session-delete: closed live agent ${sessionId}`)
}

function sessionDirectoryFor(sessionId, snapshot) {
  const location = snapshot?.location
  if (location?.kind !== 'jsonl' || typeof location.path !== 'string' || !path.isAbsolute(location.path)) {
    throw new SessionDeleteError(
      'UNSUPPORTED_STORAGE',
      'this session is not stored as a JSONL session directory and cannot be deleted by this plugin',
      409,
    )
  }
  const logPath = path.normalize(location.path)
  const directory = path.dirname(logPath)
  // JSONL stores exactly one Session per dedicated directory named by the
  // safely-encoded Session id. Never recursively remove a project directory.
  if (path.dirname(logPath) !== directory || path.dirname(directory) === directory
    || path.basename(directory) !== sessionId) {
    throw new SessionDeleteError(
      'UNSAFE_SESSION_PATH',
      'the persistence location is not a dedicated directory for this session',
      409,
    )
  }
  return directory
}

async function removeSessionFiles(sessionId, snapshot) {
  if (snapshot === undefined) return false
  const directory = sessionDirectoryFor(sessionId, snapshot)
  let info
  try {
    info = await fs.lstat(directory)
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw new SessionDeleteError('DELETE_FAILED', `cannot inspect session directory: ${error.message}`, 500)
  }
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new SessionDeleteError('UNSAFE_SESSION_PATH', 'the session path is not a real directory', 409)
  }
  try {
    await fs.rm(directory, { recursive: true, force: false, maxRetries: 3, retryDelay: 100 })
  } catch (error) {
    throw new SessionDeleteError('DELETE_FAILED', `cannot delete session files: ${error.message}`, 500)
  }
  return true
}

async function pruneRegistry(ctx, sessionId) {
  const registry = ctx.workspaceRegistry
  let firstError
  const prune = async () => {
    const state = registry.state ?? registry.requireState?.()
    if (state !== undefined) {
      const archived = state.archivedSessionIds.includes(sessionId)
      const pinned = state.pinnedSessionIds.includes(sessionId)
      if (archived || pinned) {
        const next = {
          ...state,
          archivedSessionIds: state.archivedSessionIds.filter(id => id !== sessionId),
          pinnedSessionIds: state.pinnedSessionIds.filter(id => id !== sessionId),
        }
        try {
          if (typeof registry.setState === 'function') await registry.setState(next)
          else {
            await registry.global.set(next)
            registry.state = next
          }
        } catch (error) {
          firstError ??= error
        }
      }
    }
    let workspaces = []
    try {
      workspaces = registry.list()
    } catch (error) {
      firstError ??= error
    }
    for (const workspace of workspaces) {
      try {
        const entity = registry.get?.(workspace.id) ?? workspace
        if (typeof entity.detachSession === 'function') await entity.detachSession(sessionId)
      } catch (error) {
        firstError ??= error
      }
    }
    // Drop the deleted Session's header and path facts so later registry
    // operations cannot mistake it for a still-known Session.
    for (const field of ['headers', 'sessionPaths', 'invalidSessionPaths', 'missingSessionPaths']) {
      try {
        registry[field]?.delete?.(sessionId)
      } catch (error) {
        firstError ??= error
      }
    }
  }
  try {
    if (typeof registry.enqueueOperation === 'function') await registry.enqueueOperation(prune)
    else await prune()
  } catch (error) {
    firstError ??= error
  }
  if (firstError !== undefined) {
    throw new SessionDeleteError(
      'CLEANUP_FAILED',
      `session files were deleted, but registry cleanup failed: ${firstError?.message ?? String(firstError)}`,
      500,
    )
  }
}

/**
 * Permanently delete one Session's own files and detach it from DSH's UI
 * metadata. The caller owns serialization of concurrent delete requests.
 *
 * @param {object} ctx - Host context carrying the required services.
 * @param {string} rawSessionId - exact Session id captured by the menu.
 * @returns {Promise<{sessionId: string, filesDeleted: boolean, liveAgentClosed: boolean}>}
 */
export async function deleteSession(ctx, rawSessionId) {
  const sessionId = assertSessionId(rawSessionId)
  const persistence = ctx.sessionPersistence
  const agents = ctx.get('agents')
  const sessions = ctx.get('sessions')
  const agent = agents?.get(sessionId)
  const liveSession = sessions?.get(sessionId)
  const wasLive = agent !== undefined || liveSession !== undefined

  let before
  try {
    before = await persistence.stat(sessionId)
  } catch (error) {
    throw new SessionDeleteError('SESSION_READ_FAILED', `cannot inspect session storage: ${error.message}`, 500)
  }
  if (!wasLive && before === undefined) {
    throw new SessionDeleteError('SESSION_NOT_FOUND', 'session not found', 404)
  }
  if (liveSession !== undefined && agent === undefined) {
    throw new SessionDeleteError(
      'TEARDOWN_UNAVAILABLE',
      'the session is live without a registered agent and cannot be closed safely',
      409,
    )
  }

  await stopAndDrainWork(ctx, sessionId, agent)
  if (agent !== undefined) await disposeLiveAgent(ctx, sessionId, agent)

  let snapshot
  try {
    snapshot = await persistence.stat(sessionId)
  } catch (error) {
    throw new SessionDeleteError('SESSION_READ_FAILED', `cannot inspect session storage: ${error.message}`, 500)
  }
  let filesDeleted = false
  try {
    filesDeleted = await removeSessionFiles(sessionId, snapshot)
  } catch (error) {
    if (error instanceof SessionDeleteError) throw error
    throw new SessionDeleteError('DELETE_FAILED', `cannot delete session files: ${error.message}`, 500)
  }

  try {
    await pruneRegistry(ctx, sessionId)
  } finally {
    // A live Session's disposal already made Session Controller emit
    // api-session/removed. A cold Session has no live disposal, so publish its
    // removal explicitly for open pages after local metadata is consistent.
    if (!wasLive) {
      try {
        ctx.emit('api-session/removed', sessionId)
      } catch (error) {
        logWarning(ctx, `dsh-wl-session-delete: api-session/removed failed: ${String(error)}`)
      }
    }
  }
  return { sessionId, filesDeleted, liveAgentClosed: wasLive }
}
