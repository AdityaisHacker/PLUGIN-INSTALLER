/**
 * Client half: a permanent "Delete" row in the Session context menu.
 *
 * The shipped sidebar offers Archive but never deletion. This contribution sits
 * next to the built-in rows, asks for explicit confirmation in an overlay
 * dialog, calls the Host's `/api/session-delete` route, then drops the row from
 * the local list once the Host confirms the removal.
 *
 * @module @local/session-delete/client
 */
window.__ModuleLoader__.load({
  id: '@local/session-delete',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'sessionDelete'
    const MENU_ID = 'session.delete'
    const DIALOG_ID = 'session-delete.dialog'
    /** Reuses the trash glyph the workspace package already registers. */
    const ICON_KEY = 'workspace.delete'

    const EN = {
      delete: 'Delete',
      title: 'Delete session permanently?',
      body: 'This removes the stored conversation log and cannot be undone. Archive instead if you only want to hide it.',
      confirm: 'Delete permanently',
      cancel: 'Cancel',
      failed: 'Deletion failed',
    }

    // Styling uses host theme tokens so light and dark both work.
    const overlayStyle = {
      position: 'fixed',
      inset: 0,
      background: 'var(--dsw-alias-bg-mask-1)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10000,
    }
    const panelStyle = {
      width: 'min(420px, calc(100vw - 48px))',
      background: 'var(--dsw-alias-bg-elevated)',
      border: '1px solid var(--dsw-alias-border-l2)',
      borderRadius: 12,
      padding: 20,
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)',
      color: 'var(--dsw-alias-label-primary)',
    }
    const headingStyle = { fontSize: 15, fontWeight: 600, margin: 0, marginBottom: 8 }
    const bodyStyle = {
      fontSize: 13,
      lineHeight: '20px',
      margin: 0,
      marginBottom: 20,
      color: 'var(--dsw-alias-label-secondary)',
    }
    const actionsStyle = { display: 'flex', justifyContent: 'flex-end', gap: 8 }
    const baseButton = {
      font: 'inherit',
      fontSize: 13,
      padding: '6px 14px',
      borderRadius: 8,
      cursor: 'pointer',
      border: '1px solid var(--dsw-alias-border-l2)',
      background: 'transparent',
      color: 'var(--dsw-alias-label-primary)',
    }
    const dangerButton = {
      ...baseButton,
      border: '1px solid transparent',
      background: 'var(--dsw-alias-state-error-primary)',
      color: 'var(--dsw-alias-label-primary-inverted)',
    }
    const errorStyle = {
      fontSize: 12,
      marginBottom: 12,
      color: 'var(--dsw-alias-state-error-primary)',
    }

    // The menu closes as soon as its action runs, so the dialog lives in a
    // separate overlay slot. A module-level slot plus listeners is enough state
    // and avoids depending on a store package that is not on disk.
    let pending = null
    const listeners = new Set()

    /** Ask the overlay to show the confirmation for one Session. */
    function requestDelete(sessionId, displayTitle) {
      pending = { sessionId, displayTitle }
      for (const listener of listeners) listener()
    }

    /** Close the confirmation, if any. */
    function dismissDelete() {
      if (pending === null) return
      pending = null
      for (const listener of listeners) listener()
    }

    /** Subscribe a component to the pending-request slot. */
    function usePending() {
      const [, bump] = React.useState(0)
      React.useEffect(() => {
        const listener = () => bump((count) => count + 1)
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }, [])
      return pending
    }

    /**
     * Ask the Host to delete one Session durably.
     * @param sessionId - the Session to remove.
     */
    async function deleteSession(sessionId) {
      const response = await fetch('/api/session-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
      let payload
      try {
        payload = await response.json()
      } catch {
        payload = undefined
      }
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.message ?? `request failed (${response.status})`)
      }
      return payload
    }

    /** Confirmation dialog with keyboard dismissal and a busy state. */
    function ConfirmDialog({ sessionId, displayTitle, t, onDone }) {
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState(undefined)

      const close = React.useCallback(() => {
        if (!busy) dismissDelete()
      }, [busy])

      const confirm = React.useCallback(() => {
        setBusy(true)
        setError(undefined)
        void deleteSession(sessionId)
          .then((result) => {
            setBusy(false)
            onDone(result)
          })
          .catch((cause) => {
            setBusy(false)
            setError(String(cause?.message ?? cause))
          })
      }, [sessionId, onDone])

      React.useEffect(() => {
        const keyDown = (event) => {
          if (event.key === 'Escape') close()
        }
        window.addEventListener('keydown', keyDown)
        return () => window.removeEventListener('keydown', keyDown)
      }, [close])

      return h('div', {
        style: overlayStyle,
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) close()
        },
      },
        h('div', {
          style: panelStyle,
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': 'session-delete-title',
        },
          h('h2', { id: 'session-delete-title', style: headingStyle }, t('title')),
          h('p', { style: bodyStyle }, displayTitle
            ? `${t('body')} — “${displayTitle}”`
            : t('body')),
          error === undefined ? null : h('p', { style: errorStyle }, `${t('failed')}: ${error}`),
          h('div', { style: actionsStyle },
            h('button', {
              type: 'button',
              style: baseButton,
              disabled: busy,
              onClick: close,
            }, t('cancel')),
            h('button', {
              type: 'button',
              style: dangerButton,
              disabled: busy,
              onClick: confirm,
            }, busy ? '…' : t('confirm')),
          ),
        ),
      )
    }

    /** Overlay occupant: renders the confirmation while one is pending. */
    function DeleteDialog({ t, sessions }) {
      const request = usePending()
      if (request === null) return null
      return h(ConfirmDialog, {
        sessionId: request.sessionId,
        displayTitle: request.displayTitle,
        t,
        onDone: (result) => {
          const sessionId = result?.sessionId ?? request.sessionId
          dismissDelete()
          // The Host removed the log; drop the row from the local list now
          // instead of waiting for the next list refresh.
          try {
            sessions?.handleSessionRemoved?.(sessionId)
          } catch {}
          try {
            const rowEl = document.querySelector(`[data-session-id="${sessionId}"]`) ||
                          document.querySelector(`[data-key="${sessionId}"]`)
            if (rowEl) rowEl.remove()
          } catch {}
          try {
            if (window.location.hash.includes(sessionId) || window.location.pathname.includes(sessionId)) {
              window.location.reload()
            }
          } catch {}
        },
      })
    }

    const plugin = {
      inject: ['slots', 'locale', 'contextMenus', 'sessions'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en: EN }), 'session-delete: locale')

        const sessions = ctx.get('sessions') || ctx.sessions
        const t = ctx.locale.bind(NS)

        // One extra session-menu row, right after the built-in Archive.
        ctx.effect(() => ctx.contextMenus.register({
          id: MENU_ID,
          target: 'session',
          order: 700,
          observe: () => [sessions?.list, ctx.locale].filter(Boolean),
          resolve: ({ sessionId, displayTitle }) => {
            const row = sessions?.list?.getSnapshot?.()?.byId?.[sessionId]
            // Deleting a live Session would pull the log out from under the agent.
            if (row?.running === true) return []
            return [{
              id: 'delete',
              label: t('delete'),
              icon: { key: ICON_KEY },
              danger: true,
              separatorBefore: true,
              afterContent: true,
              run: () => requestDelete(sessionId, displayTitle),
            }]
          },
        }), 'session-delete: menu')

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: DIALOG_ID,
          locale: NS,
          inject: () => ({ sessions }),
        }, DeleteDialog))
      },
    }

    return plugin
  },
})
