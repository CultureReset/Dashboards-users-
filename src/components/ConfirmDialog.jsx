import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

// Accessible replacement for window.confirm / window.alert.
//
//   const confirm = useConfirm()
//   if (!(await confirm({ title, message, confirmLabel, danger: true }))) return
//
// role="alertdialog" + aria-modal, focus moves into the dialog (to Cancel, the
// safe choice), Tab is trapped inside, Escape cancels, and focus returns to
// whatever opened it. `alert` style notices pass `cancelLabel: null`.

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null) // { options, resolve }

  const confirm = useCallback(
    (options = {}) => new Promise((resolve) => setDialog({ options, resolve })),
    [],
  )

  const close = (answer) => {
    dialog?.resolve(answer)
    setDialog(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && <DialogView options={dialog.options} onAnswer={close} />}
    </ConfirmContext.Provider>
  )
}

/** Returns confirm(options) -> Promise<boolean>. Falls back to window.confirm outside a provider. */
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  return ctx || ((options = {}) => Promise.resolve(window.confirm(options.message || options.title || 'Are you sure?')))
}

export function DialogView({ options, onAnswer }) {
  const {
    title = 'Are you sure?',
    message = '',
    confirmLabel = 'Continue',
    cancelLabel = 'Cancel',
    danger = false,
  } = options
  const ref = useRef(null)
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)
  const opener = useRef(typeof document !== 'undefined' ? document.activeElement : null)
  const titleId = 'confirm-dialog-title'
  const descId = 'confirm-dialog-desc'

  useEffect(() => {
    const previous = opener.current
    ;(cancelLabel === null ? confirmRef.current : cancelRef.current)?.focus()
    return () => previous?.focus?.()
  }, [cancelLabel])

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onAnswer(false)
      return
    }
    if (e.key !== 'Tab') return
    const items = ref.current?.querySelectorAll('button:not([disabled])')
    if (!items?.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onAnswer(false) }}>
      <div
        ref={ref}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? descId : undefined}
        onKeyDown={onKeyDown}
      >
        <h2 id={titleId}>{title}</h2>
        {message && <p id={descId}>{message}</p>}
        <div className="dialog-actions">
          {cancelLabel !== null && (
            <button type="button" ref={cancelRef} onClick={() => onAnswer(false)}>{cancelLabel}</button>
          )}
          <button
            type="button"
            ref={confirmRef}
            className={danger ? 'danger' : 'primary'}
            onClick={() => onAnswer(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
