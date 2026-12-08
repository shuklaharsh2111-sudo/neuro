import { useState } from 'react'
import axios from 'axios'
import { X, UserPlus, Pencil } from 'lucide-react'

// Add a user (user == null) or edit an existing one.
export default function UserModal({ user = null, users = [], onClose, onSaved }) {
  const editing = Boolean(user)
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    role: user?.role || 'user',
    manager: user?.manager?.id || '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.name.trim()) return setError('Name is required')
    if (!editing && !form.email.trim()) return setError('Email is required')
    if (!editing && form.password.length < 6) {
      return setError('Password must be at least 6 characters')
    }
    if (editing && form.password && form.password.length < 6) {
      return setError('New password must be at least 6 characters')
    }

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        role: form.role,
        manager: form.manager || null,
      }
      if (form.password) payload.password = form.password

      const res = editing
        ? await axios.patch(`/api/admin/users/${user.id}`, payload, { withCredentials: true })
        : await axios.post(
            '/api/admin/users',
            { ...payload, email: form.email.trim() },
            { withCredentials: true }
          )
      onSaved(res.data, editing)
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  const managers = users.filter((u) => u.id !== user?.id && u.isActive)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal modal--narrow"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="modal__header">
          <h2 className="modal__title-row">
            {editing ? <Pencil size={17} /> : <UserPlus size={17} />}
            {editing ? 'Edit user' : 'Add user'}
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
                disabled={editing}
              />
            </div>
          </label>

          <label className="field">
            <span>{editing ? 'New password (leave blank to keep)' : 'Password'}</span>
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

          <div className="form-row">
            <label className="field">
              <span>Role</span>
              <div className="field__input">
                <select value={form.role} onChange={set('role')}>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </label>

            <label className="field">
              <span>Reporting manager</span>
              <div className="field__input">
                <select value={form.manager} onChange={set('manager')}>
                  <option value="">Not assigned</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>
        </div>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add user'}
          </button>
        </div>
      </form>
    </div>
  )
}
