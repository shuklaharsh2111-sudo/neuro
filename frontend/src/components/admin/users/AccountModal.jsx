import { useState } from 'react'
import axios from 'axios'
import { X, UserPlus, Pencil } from 'lucide-react'
import { ROLES, api, errMsg, getId, roleLabel } from './userHelpers'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Admin's form: just the login account (name, email, password, role, manager).
// Employee records (payroll, documents, onboarding...) are in the HR panel.
export default function AccountModal({ user = null, users = [], me, onClose, onSaved }) {
  const editing = Boolean(user)
  const isSelf = editing && getId(user) === getId(me)

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    role: user?.role || 'user',
    manager: getId(user?.manager) || ''
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  const submit = async e => {
    e.preventDefault()
    setError('')

    if (!form.name.trim()) return setError('Name is required')
    if (!EMAIL_RE.test(form.email.trim())) return setError('Enter a valid email address')
    if (!editing && form.password.length < 6) {
      return setError('Password must be at least 6 characters')
    }

    setSaving(true)

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        role: form.role,
        manager: form.manager || null
      }

      const { data } = editing
        ? await axios.patch(`/api/admin/users/${getId(user)}`, payload, api)
        : await axios.post('/api/admin/users', { ...payload, password: form.password }, api)

      onSaved(data)
    } catch (err) {
      setError(errMsg(err, 'Something went wrong'))
    } finally {
      setSaving(false)
    }
  }

  const managers = users.filter(u => getId(u) !== getId(user) && u.isActive)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal modal--narrow"
        onClick={e => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="modal__header">
          <h2 className="modal__title-row">
            {editing ? <Pencil size={17} /> : <UserPlus size={17} />}
            {editing ? 'Edit account' : 'Add workforce'}
          </h2>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}

          <label className="field">
            <span>Full name</span>
            <div className="field__input">
              <input value={form.name} onChange={set('name')} placeholder="Aarav Sharma" autoFocus />
            </div>
          </label>

          <label className="field">
            <span>Email</span>
            <div className="field__input">
              <input
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="aarav@company.com"
              />
            </div>
          </label>

          {!editing && (
            <label className="field">
              <span>Password</span>
              <div className="field__input">
                <input
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                />
              </div>
            </label>
          )}

          <div className="form-row">
            <label className="field">
              <span>Role</span>
              <div className="field__input">
                <select value={form.role} onChange={set('role')} disabled={isSelf}>
                  {[...ROLES].reverse().map(r => (
                    <option key={r} value={r}>{roleLabel(r)}</option>
                  ))}
                </select>
              </div>
            </label>

            <label className="field">
              <span>Reporting manager</span>
              <div className="field__input">
                <select value={form.manager} onChange={set('manager')}>
                  <option value="">Not assigned</option>
                  {managers.map(m => (
                    <option key={getId(m)} value={getId(m)}>{m.name}</option>
                  ))}
                </select>
              </div>
            </label>
          </div>

          {editing && (
            <p className="muted" style={{ fontSize: 12 }}>
              Passwords are changed from the key icon on the user card. Payroll, documents and
              other workforce details are managed in the HR panel.
            </p>
          )}
        </div>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add Workforce'}
          </button>
        </div>
      </form>
    </div>
  )
}
