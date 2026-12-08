import { useState } from 'react'
import axios from 'axios'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { api, errMsg, getId } from './userHelpers'

export default function ChangePasswordModal({ user, onClose, onChanged }) {
  const [pw, setPw] = useState({ next: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async e => {
    e.preventDefault()

    if (pw.next.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (pw.next !== pw.confirm) {
      setError('The two passwords do not match.')
      return
    }

    setBusy(true)
    setError('')

    try {
      await axios.patch(`/api/admin/users/${getId(user)}`, { password: pw.next }, api)
      onChanged(`Password changed for ${user.name}.`)
    } catch (err) {
      setError(errMsg(err, 'Could not change password'))
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal modal--narrow"
        onClick={e => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="au-ban-head">
          <span><KeyRound size={20} /></span>

          <div>
            <h3>Change password</h3>
            <p>Set a new password for {user.name} ({user.email}).</p>
          </div>
        </div>

        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}

          <label className="x-field">
            <span>New password *</span>

            <div className="au-password">
              <input
                type={show ? 'text' : 'password'}
                value={pw.next}
                onChange={e => setPw(p => ({ ...p, next: e.target.value }))}
                minLength={6}
                maxLength={72}
                required
                autoFocus
                autoComplete="new-password"
                placeholder="At least 6 characters"
              />

              <button
                type="button"
                onClick={() => setShow(v => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <label className="x-field">
            <span>Confirm new password *</span>

            <input
              type={show ? 'text' : 'password'}
              value={pw.confirm}
              onChange={e => setPw(p => ({ ...p, confirm: e.target.value }))}
              minLength={6}
              maxLength={72}
              required
              autoComplete="new-password"
              placeholder="Type it again"
            />
          </label>
        </div>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>

          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || !pw.next || !pw.confirm}
          >
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
      </form>
    </div>
  )
}
