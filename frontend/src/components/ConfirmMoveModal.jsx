import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import '../styles/admin.css'

// Warning shown when a task is dragged backwards (for example Completed -> New).
export default function ConfirmMoveModal({ title, fromLabel, toLabel, detail, onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel, busy])

  const confirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={busy ? undefined : onCancel}>
      <div
        className="modal modal--narrow"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="move-title"
        aria-describedby="move-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h2 id="move-title" className="modal__title-row">
            <TriangleAlert size={18} /> Move task back?
          </h2>
        </div>

        <p id="move-desc" className="confirm-text">
          <strong>{title}</strong> is currently <strong>{fromLabel}</strong>. Moving it back to{' '}
          <strong>{toLabel}</strong> {detail}
        </p>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onCancel} disabled={busy} autoFocus>
            Keep it in {fromLabel}
          </button>
          <button type="button" className="btn btn--danger" onClick={confirm} disabled={busy}>
            {busy ? 'Moving…' : `Move to ${toLabel}`}
          </button>
        </div>
      </div>
    </div>
  )
}
