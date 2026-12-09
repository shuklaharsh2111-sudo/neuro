import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LogOut } from 'lucide-react'
import '../styles/accountmodals.css'

// Second step of logout: nothing happens until the user confirms here.
// Rendered into <body> so it is always centred and never stretched by the
// sidebar or page it was opened from.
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

  return createPortal(
    <div className="acm-overlay" onClick={busy ? undefined : onCancel}>
      <div
        className="acm-card acm-card--sm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        aria-describedby="logout-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="acm-icon acm-icon--danger"><LogOut size={22} /></span>
        <h2 id="logout-title">Log out of NEURO?</h2>
        <p id="logout-desc">You'll need to sign in again to get back in.</p>

        <div className="acm-actions">
          <button type="button" className="acm-btn" onClick={onCancel} disabled={busy} autoFocus>
            Stay logged in
          </button>
          <button type="button" className="acm-btn acm-btn--danger" onClick={confirm} disabled={busy}>
            {busy ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
