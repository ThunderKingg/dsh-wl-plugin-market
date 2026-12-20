/**
 * Host half of dsh-wl-session-delete.
 *
 * The Web GUI's Client half calls one package-owned, authenticated route. The
 * route rejects non-owner peers, accepts only POST JSON, and serializes deletes
 * so two menu clicks cannot race each other.
 */
import { deleteSession, SessionDeleteError } from './session-delete.js'

const ROUTE_PATH = '/dsh-wl-session-delete/delete'
const MAX_BODY_BYTES = 8 * 1024

export const inject = ['webServer', 'sessionPersistence', 'workspaceRegistry']

function sendJson(res, status, payload, extraHeaders = {}) {
  if (res.writableEnded || res.destroyed) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  })
  res.end(body)
}

async function readJsonBody(req) {
  const contentType = req.headers['content-type']
  if (typeof contentType !== 'string' || !contentType.toLowerCase().startsWith('application/json')) {
    throw new SessionDeleteError('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json', 415)
  }
  let size = 0
  let tooLarge = false
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      tooLarge = true
      chunks.length = 0
    } else if (!tooLarge) {
      chunks.push(chunk)
    }
  }
  if (tooLarge) throw new SessionDeleteError('REQUEST_TOO_LARGE', 'request body is too large', 413)
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('expected an object')
    return value
  } catch (error) {
    throw new SessionDeleteError('INVALID_REQUEST', `invalid JSON request: ${error.message}`, 400)
  }
}

async function handleRequest(ctx, enqueue, req, res, peer) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'POST is required' } }, { Allow: 'POST' })
    return
  }
  if (peer?.principal?.kind !== 'owner') {
    sendJson(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'only the local owner may delete sessions' } })
    return
  }
  try {
    const body = await readJsonBody(req)
    const result = await enqueue(() => deleteSession(ctx, body.sessionId))
    sendJson(res, 200, { ok: true, ...result })
  } catch (error) {
    if (error instanceof SessionDeleteError) {
      sendJson(res, error.status, { ok: false, error: { code: error.code, message: error.message } })
      return
    }
    try {
      ctx.logger.warn(`dsh-wl-session-delete: unexpected failure: ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
    } catch {
      // Keep the HTTP response independent of logging.
    }
    sendJson(res, 500, {
      ok: false,
      error: { code: 'DELETE_FAILED', message: error instanceof Error ? error.message : String(error) },
    })
  }
}

/**
 * Mount the authenticated route that the Client half calls.
 * @param {object} ctx - Host context supplied by DSH.
 */
export function apply(ctx) {
  let tail = Promise.resolve()
  const enqueue = (operation) => {
    const result = tail.then(operation)
    tail = result.then(() => undefined, () => undefined)
    return result
  }
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    handler: (req, res, peer) => handleRequest(ctx, enqueue, req, res, peer),
  }), 'dsh-wl-session-delete: delete route')
}
