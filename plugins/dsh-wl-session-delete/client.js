window.__ModuleLoader__.load({
  id: 'dsh-wl-session-delete',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement

    const NS = 'dsh-wl-session-delete'
    const ICON_KEY = 'dsh-wl-session-delete.trash'
    const ENDPOINT = 'dsh-wl-session-delete/delete'

    const zh = {
      'menu.deleteSession': '删除会话',
      'session.untitled': '未命名',
      'confirm.title': '永久删除此会话？',
      'confirm.description': '“{title}”的聊天记录、会话文件及其在工作区中的记录都会被永久删除，无法恢复。正在运行的工作会先被停止。',
      'confirm.cancel': '取消',
      'confirm.confirm': '永久删除',
      'confirm.deleting': '正在删除…',
      'confirm.close': '关闭',
      'confirm.pending': '正在停止工作并删除会话文件…',
      'toast.deleted': '已永久删除会话“{title}”',
      'toast.deletedCurrent': '已永久删除当前会话，并打开新会话',
      'toast.deletedCurrentNoNew': '已永久删除当前会话',
      'errors.notFound': '该会话已不存在，可能已被删除。请关闭对话框并刷新列表。',
      'errors.invalid': '会话标识无效，无法删除。',
      'errors.forbidden': '只有本机所有者可以删除会话。',
      'errors.active': '该会话的工作未能及时停止，请稍后重试。',
      'errors.unsupported': '当前会话的存储方式不支持直接删除文件。',
      'errors.unsafe': '会话文件路径校验失败，已停止删除以保护其他文件。',
      'errors.teardown': '无法安全关闭仍打开的会话，请重启 DeepSeek Harness 后重试。',
      'errors.readFailed': '读取会话存储失败，请刷新页面后重试。',
      'errors.cleanup': '会话文件已删除，但更新工作区记录失败，请刷新页面。',
      'errors.failed': '删除会话失败，请稍后重试。',
      'errors.network': '无法连接到 DeepSeek Harness，请重试。',
    }

    const en = {
      'menu.deleteSession': 'Delete session',
      'session.untitled': 'Untitled',
      'confirm.title': 'Permanently delete this session?',
      'confirm.description': 'The conversation, its session files, and its Workspace entries for “{title}” will be permanently deleted. This cannot be undone. Any work still running in this session will be stopped first.',
      'confirm.cancel': 'Cancel',
      'confirm.confirm': 'Delete permanently',
      'confirm.deleting': 'Deleting…',
      'confirm.close': 'Close',
      'confirm.pending': 'Stopping work and deleting session files…',
      'toast.deleted': 'Session “{title}” was permanently deleted',
      'toast.deletedCurrent': 'Current session deleted. Opened a new session.',
      'toast.deletedCurrentNoNew': 'Current session was permanently deleted',
      'errors.notFound': 'This session no longer exists. Close this dialog and refresh the list.',
      'errors.invalid': 'This session identifier is invalid and cannot be deleted.',
      'errors.forbidden': 'Only the local owner may delete sessions.',
      'errors.active': 'The session’s work could not be stopped in time. Try again shortly.',
      'errors.unsupported': 'This session storage backend does not support deleting its files here.',
      'errors.unsafe': 'The session file path failed validation, so deletion was stopped to protect other files.',
      'errors.teardown': 'The still-open session could not be closed safely. Restart DeepSeek Harness and try again.',
      'errors.readFailed': 'Could not read the session storage. Refresh the page and try again.',
      'errors.cleanup': 'The session files were deleted, but updating Workspace records failed. Refresh the page.',
      'errors.failed': 'Could not delete the session. Try again shortly.',
      'errors.network': 'Could not reach DeepSeek Harness. Try again.',
    }

    const STYLES = `
.dsh-wl-delete-root {
  position: fixed;
  inset: 0;
  z-index: 1200;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-bg-base) 64%, transparent));
  backdrop-filter: var(--dsw-mask-blur, blur(3px));
  animation: dsh-wl-delete-fade 140ms ease-out;
}

.dsh-wl-delete-dialog {
  box-sizing: border-box;
  width: min(380px, 100%);
  max-height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin: 0;
  padding: 0 0 24px;
  border: 0;
  border-radius: var(--dsw-radius-panel, 16px);
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px color-mix(in srgb, var(--dsw-alias-label-primary) 20%, transparent));
  animation: dsh-wl-delete-rise 160ms ease-out;
}

.dsh-wl-delete-dialog:focus {
  outline: none;
}

.dsh-wl-delete-content {
  display: flex;
  flex-direction: column;
  width: 100%;
}

.dsh-wl-delete-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 22px 24px 12px;
}

.dsh-wl-delete-title {
  overflow-wrap: anywhere;
  margin: 0;
  padding-top: 2px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dsh-wl-delete-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin: -2px -4px 0 0;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}

.dsh-wl-delete-description {
  overflow-wrap: anywhere;
  margin: 0;
  padding: 0 24px;
  font-size: 14px;
  line-height: 22px;
  font-weight: 400;
  color: var(--dsw-alias-label-primary);
}

.dsh-wl-delete-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 18px;
  margin-top: 8px;
  padding: 0 24px;
}

.dsh-wl-delete-status {
  min-height: 18px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}

.dsh-wl-delete-error {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-state-error-primary);
  overflow-wrap: anywhere;
}

.dsh-wl-delete-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 24px;
}

.dsh-wl-delete-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  min-width: 72px;
  padding: 0 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.dsh-wl-delete-button-danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, var(--dsw-alias-border-l1));
  color: var(--dsw-alias-state-error-primary);
  font-weight: 500;
}

.dsh-wl-delete-button:disabled,
.dsh-wl-delete-close:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.dsh-wl-delete-button:focus-visible,
.dsh-wl-delete-close:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}

@media (hover: hover) {
  .dsh-wl-delete-button:not(:disabled):not(.dsh-wl-delete-button-danger):hover {
    background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  }

  .dsh-wl-delete-button-danger:not(:disabled):hover {
    background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
  }

  .dsh-wl-delete-close:not(:disabled):hover {
    background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  }
}

@keyframes dsh-wl-delete-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes dsh-wl-delete-rise {
  from { opacity: 0; transform: translateY(4px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .dsh-wl-delete-root,
  .dsh-wl-delete-dialog {
    animation: none;
  }
}
`

    class RequestFailure extends Error {
      constructor(code, message) {
        super(message)
        this.name = 'SessionDeleteRequestError'
        this.code = code
      }
    }

    function createRequestStore() {
      let state = null
      let nextKey = 1
      const listeners = new Set()
      const emit = () => {
        for (const listener of [...listeners]) {
          try {
            listener()
          } catch (error) {
            console.error('dsh-wl-session-delete: request listener failed', error)
          }
        }
      }
      return {
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        getSnapshot() {
          return state
        },
        open(request) {
          state = { ...request, key: nextKey++ }
          emit()
        },
        clear(key) {
          if (key !== undefined && state?.key !== key) return
          if (state === null) return
          state = null
          emit()
        },
      }
    }

    function endpointUrl() {
      const base = typeof document !== 'undefined' && document.baseURI
        ? document.baseURI
        : window.location.href
      return new URL(ENDPOINT, base).href
    }

    function errorDetail(error) {
      return error instanceof Error ? error.message : String(error)
    }

    async function requestDelete(sessionId) {
      let response
      try {
        response = await fetch(endpointUrl(), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sessionId }),
        })
      } catch (error) {
        throw new RequestFailure('NETWORK', errorDetail(error))
      }
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new RequestFailure('INVALID_RESPONSE', `HTTP ${response.status}`)
      }
      if (!response.ok || payload === null || payload.ok !== true) {
        const code = typeof payload?.error?.code === 'string' ? payload.error.code : 'DELETE_FAILED'
        const message = typeof payload?.error?.message === 'string'
          ? payload.error.message
          : `HTTP ${response.status}`
        throw new RequestFailure(code, message)
      }
      return payload
    }

    function workspacesOf(ctx) {
      const workspaces = ctx.get('workspaces')
      return workspaces?.list?.getSnapshot?.()
    }

    function workspaceIdOf(ctx, sessionId) {
      const snapshot = workspacesOf(ctx)
      return snapshot?.items?.find(item => item.sessionIds.includes(sessionId))?.workspaceId
    }

    function isCurrentSession(ctx, sessionId) {
      const sessions = ctx.get('sessions')
      const row = sessions?.list?.getSnapshot?.()?.byId?.[sessionId]
      return (row?.retainedBy?.mainView ?? 0) > 0
    }

    function TrashIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('path', { d: 'M4 7h16' }),
        h('path', { d: 'M9.25 7V5.3c0-.72.55-1.3 1.25-1.3h3c.7 0 1.25.58 1.25 1.3V7' }),
        h('path', { d: 'M6.2 7.7l.72 11.1c.08.93.83 1.7 1.77 1.7h6.62c.94 0 1.69-.77 1.77-1.7l.72-11.1' }),
        h('path', { d: 'M10.1 11v5.5M13.9 11v5.5' }),
      )
    }

    function CloseIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round',
        'aria-hidden': true,
      },
        h('path', { d: 'M4 4l8 8M12 4l-8 8' }),
      )
    }

    return {
      inject: ['slots', 'contextMenus', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const store = createRequestStore()
        const subscribeLocale = listener => ctx.locale.subscribe(listener)
        const readLocale = () => ctx.locale.getSnapshot()

        function localizeError(code) {
          switch (code) {
            case 'SESSION_NOT_FOUND': return t('errors.notFound')
            case 'INVALID_SESSION_ID': return t('errors.invalid')
            case 'FORBIDDEN': return t('errors.forbidden')
            case 'SESSION_ACTIVE': return t('errors.active')
            case 'UNSUPPORTED_STORAGE': return t('errors.unsupported')
            case 'UNSAFE_SESSION_PATH': return t('errors.unsafe')
            case 'TEARDOWN_UNAVAILABLE':
            case 'TEARDOWN_FAILED': return t('errors.teardown')
            case 'SESSION_READ_FAILED': return t('errors.readFailed')
            case 'CLEANUP_FAILED': return t('errors.cleanup')
            case 'NETWORK':
            case 'INVALID_RESPONSE': return t('errors.network')
            default: return t('errors.failed')
          }
        }

        function DeleteDialog({ request }) {
          const [busy, setBusy] = React.useState(false)
          const [error, setError] = React.useState(null)
          const dialogRef = React.useRef(null)
          const cancelRef = React.useRef(null)
          const busyRef = React.useRef(false)
          const completedRef = React.useRef(false)
          const mountedRef = React.useRef(true)

          React.useEffect(() => () => { mountedRef.current = false }, [])

          React.useEffect(() => {
            if (!busy) return
            try {
              dialogRef.current?.focus({ preventScroll: true })
            } catch {
              dialogRef.current?.focus()
            }
          }, [busy])

          React.useEffect(() => {
            const dialog = dialogRef.current
            const previous = document.activeElement
            try {
              cancelRef.current?.focus({ preventScroll: true })
            } catch {
              cancelRef.current?.focus()
            }

            const onKeyDown = (event) => {
              if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
              if (event.key === 'Escape' && !event.shiftKey) {
                event.preventDefault()
                if (!busyRef.current) store.clear(request.key)
                return
              }
              if (event.key !== 'Tab' || dialog === null) return
              const items = [...dialog.querySelectorAll('button:not(:disabled)')]
              if (items.length === 0) {
                event.preventDefault()
                dialog.focus()
                return
              }
              const first = items[0]
              const last = items[items.length - 1]
              const active = document.activeElement
              if (event.shiftKey && (active === first || !dialog.contains(active))) {
                event.preventDefault()
                last.focus()
              } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
                event.preventDefault()
                first.focus()
              }
            }

            document.addEventListener('keydown', onKeyDown)
            return () => {
              document.removeEventListener('keydown', onKeyDown)
              if (!completedRef.current && previous instanceof HTMLElement
                && previous !== document.body && previous.isConnected) {
                try {
                  previous.focus({ preventScroll: true })
                } catch {
                  // The invoking trigger may have moved; no focus target is required then.
                }
              }
            }
          }, [request.key])

          const close = React.useCallback(() => {
            if (!busyRef.current) store.clear(request.key)
          }, [request.key])

          const confirm = React.useCallback(async () => {
            if (busyRef.current) return
            busyRef.current = true
            setBusy(true)
            setError(null)
            const sessionId = request.sessionId
            const wasCurrent = isCurrentSession(ctx, sessionId)
            const workspaceId = workspaceIdOf(ctx, sessionId) ?? request.workspaceId
            try {
              await requestDelete(sessionId)
              completedRef.current = true
              store.clear(request.key)
              let openedNew = false
              if (wasCurrent) {
                try {
                  const uiWorkspace = ctx.get('uiWorkspace')
                  if (typeof uiWorkspace?.startSession === 'function') {
                    uiWorkspace.startSession(workspaceId)
                    openedNew = true
                  }
                } catch (navigationError) {
                  console.warn('dsh-wl-session-delete: could not open a new session', navigationError)
                }
              }
              const title = request.displayTitle || t('session.untitled')
              try {
                const notice = wasCurrent
                  ? t(openedNew ? 'toast.deletedCurrent' : 'toast.deletedCurrentNoNew')
                  : t('toast.deleted', { title })
                ctx.contextMenus.notify(notice, true)
              } catch (noticeError) {
                console.warn('dsh-wl-session-delete: could not show the success notice', noticeError)
              }
            } catch (failure) {
              console.warn('dsh-wl-session-delete: delete request failed', failure)
              busyRef.current = false
              if (!mountedRef.current) return
              setBusy(false)
              setError(failure instanceof RequestFailure ? localizeError(failure.code) : t('errors.network'))
            }
          }, [request, t])

          const title = request.displayTitle || t('session.untitled')
          return h('div', {
            className: 'dsh-wl-delete-root',
            role: 'presentation',
            onClick: event => { if (event.target === event.currentTarget) close() },
          },
            h('div', {
              ref: dialogRef,
              className: 'dsh-wl-delete-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'dsh-wl-delete-title',
              'aria-describedby': 'dsh-wl-delete-description',
              'aria-busy': busy ? 'true' : 'false',
              tabIndex: -1,
            },
              h('div', { className: 'dsh-wl-delete-content' },
                h('div', { className: 'dsh-wl-delete-header' },
                  h('h2', { id: 'dsh-wl-delete-title', className: 'dsh-wl-delete-title' }, t('confirm.title')),
                  h('button', {
                    type: 'button',
                    className: 'dsh-wl-delete-close',
                    'aria-label': t('confirm.close'),
                    disabled: busy,
                    onClick: close,
                  }, h(CloseIcon)),
                ),
                h('p', { id: 'dsh-wl-delete-description', className: 'dsh-wl-delete-description' },
                  t('confirm.description', { title }),
                ),
                h('div', { className: 'dsh-wl-delete-body' },
                  h('div', { className: 'dsh-wl-delete-status', role: 'status', 'aria-live': 'polite' },
                    busy ? t('confirm.pending') : '',
                  ),
                  error === null ? null : h('p', { className: 'dsh-wl-delete-error', role: 'alert' }, error),
                ),
              ),
              h('div', { className: 'dsh-wl-delete-footer' },
                h('button', {
                  ref: cancelRef,
                  type: 'button',
                  className: 'dsh-wl-delete-button',
                  disabled: busy,
                  onClick: close,
                }, t('confirm.cancel')),
                h('button', {
                  type: 'button',
                  className: 'dsh-wl-delete-button dsh-wl-delete-button-danger',
                  disabled: busy,
                  onClick: confirm,
                }, busy ? t('confirm.deleting') : t('confirm.confirm')),
              ),
            ),
          )
        }

        function DeleteConfirmOverlay() {
          React.useSyncExternalStore(subscribeLocale, readLocale)
          const request = React.useSyncExternalStore(store.subscribe, store.getSnapshot)
          if (request === null) return null
          return h(React.Fragment, null,
            h('style', { key: 'dsh-wl-delete-style' }, STYLES),
            ReactDOM.createPortal(
              h(DeleteDialog, { key: request.key, request }),
              document.body,
            ),
          )
        }

        ctx.effect(
          () => ctx.locale.register(NS, { zh, en }),
          'dsh-wl-session-delete: locale dictionaries',
        )

        ctx.effect(() => ctx.contextMenus.register({
          id: 'dsh-wl-session-delete.delete-session',
          target: 'session',
          order: 700,
          observe: () => [ctx.locale],
          resolve: target => [{
            id: 'delete-session',
            label: t('menu.deleteSession'),
            icon: { key: ICON_KEY },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            run: () => {
              if (target === null || typeof target.sessionId !== 'string') return
              store.open({
                sessionId: target.sessionId,
                displayTitle: typeof target.displayTitle === 'string' ? target.displayTitle : '',
                workspaceId: workspaceIdOf(ctx, target.sessionId),
              })
            },
          }],
        }), 'dsh-wl-session-delete: session menu contribution')

        ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
          name: 'contextMenu.icon',
          key: ICON_KEY,
        }, TrashIcon))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-wl-session-delete.confirm',
          order: 700,
        }, DeleteConfirmOverlay))
      },
    }
  },
})
