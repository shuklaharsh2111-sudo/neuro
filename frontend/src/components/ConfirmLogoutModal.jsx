import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import '../styles/admin.css'

// Second step of logout: nothing happens until the user confirms here.
export default function ConfirmLogoutModal({ onConfirm, onCancel }) {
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
        aria-labelledby="logout-title"
        aria-describedby="logout-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h2 id="logout-title" className="modal__title-row">
            <LogOut size={17} /> Log out?
          </h2>
        </div>

        <p id="logout-desc" className="confirm-text">
          Are you sure you want to log out? You'll need to sign in again to get back in.
        </p>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onCancel} disabled={busy} autoFocus>
            Stay logged in
          </button>
          <button type="button" className="btn btn--danger" onClick={confirm} disabled={busy}>
            {busy ? 'Logging out…' : 'Yes, log out'}
          </button>
        </div>
      </div>
    </div>
  )
}
