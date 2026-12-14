import { useState } from 'react'
import { Ban, ShieldCheck, Trash2 } from 'lucide-react'

export const REASON_MIN = 3
export const REASON_MAX = 500

const COPY = {
  deactivate: {
    Icon: Ban,
    title: (name) => `Deactivate ${name}?`,
    label: 'Reason for deactivating this account *',
    placeholder: 'Why should this account be banned? (visible to the Super Admin)',
    submit: 'Send deactivation request',
  },
  reactivate: {
    Icon: ShieldCheck,
    title: (name) => `Reactivate ${name}?`,
    label: 'Reason for reactivating this account *',
    placeholder: 'Why should this account get access back?',
    submit: 'Send reactivation request',
  },
  delete: {
    Icon: Trash2,
    title: (name) => `Delete ${name}?`,
    label: 'Reason for deleting this account *',
    placeholder: 'Why should this account be deleted?',
    submit: 'Send deletion request',
  },
}

const DIRECT_SUBMIT = { deactivate: 'Deactivate account', reactivate: 'Reactivate account', delete: 'Delete account' }

// Used by Admin and HR (files a request) and by the Super Admin (`direct`: applied at once). Nothing happens to the account until the Super Admin approves the request.
// `onSubmit(reason)` resolves to '' on success, or to an error message to show in the dialog.
export default function ActionRequestModal({ user, action, onClose, onSubmit, direct = false }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const copy = COPY[action]
  if (!user || !copy) return null
  const { Icon } = copy
  const valid = reason.trim().length >= REASON_MIN

  const submit = async (e) => {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError('')
    const failure = await onSubmit(reason.trim())
    setBusy(false)
    if (failure) setError(failure)
    else onClose()
  }

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="au-ban-head">
          <span><Icon size={20} /></span>
          <div>
            <h3>{copy.title(user.name)}</h3>
            <p>
              {direct
                ? 'This takes effect straight away. The reason is kept with the account.'
                : 'This is not done straight away. The request goes to the Super Admin, and the account only changes once they approve it.'}
            </p>
          </div>
        </div>

        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}
          <label className="x-field">
            <span>{copy.label}</span>
            <textarea
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={REASON_MAX}
              placeholder={copy.placeholder}
              required
              autoFocus
            />
            <small className="muted">{reason.trim().length}/{REASON_MAX}</small>
          </label>
        </div>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={`btn ${action === 'reactivate' ? 'btn--primary' : 'btn--danger'}`} disabled={busy || !valid}>
            {busy ? (direct ? 'Saving…' : 'Sending…') : direct ? DIRECT_SUBMIT[action] : copy.submit}
          </button>
        </div>
      </form>
    </div>
  )
}
