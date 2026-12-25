import { useState } from 'react'
import axios from 'axios'
import { Users } from 'lucide-react'
import { api, errMsg, getId } from './userHelpers'
import { isManager } from '../../../utils/roles'
import { designationsFor } from '../../../utils/designations'

const managerOf = (u) => {
  const m = u.employment?.reportingManager || u.manager
  return m ? String(m._id || m.id || m) : ''
}

// Admin picks who is in a manager's team.
export default function AssignMembersModal({ manager, users, onClose, onSaved }) {
  const managerId = String(getId(manager))
  // Only people in the manager's department who hold one of its job titles (the designation dropdown list).
  const norm = (v) => String(v || '').trim().toLowerCase()
  const department = manager.employment?.department
  const titles = designationsFor(department).map(norm)
  const people = users.filter((u) => String(getId(u)) !== managerId && !['admin', 'superadmin'].includes(u.role) &&
    u.accountStatus !== 'deleted' && !isManager(u.employment) &&
    norm(u.employment?.department) === norm(department) && titles.includes(norm(u.employment?.designation)))
  const [picked, setPicked] = useState(() => people.filter((u) => managerOf(u) === managerId).map((u) => String(getId(u))))
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  // The department's roles for the dropdown, each with how many accounts hold it. The manager post is not a team role.
  const roles = designationsFor(department)
    .filter((title) => norm(title) !== norm(`${department} Manager`))
    .map((title) => ({ title, count: people.filter((u) => norm(u.employment?.designation) === norm(title)).length }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const nameOf = (id) => users.find((u) => String(getId(u)) === id)?.name

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await axios.put(`/api/admin/users/${managerId}/team`, { userIds: picked }, api)
      await onSaved()
    } catch (err) {
      setError(errMsg(err, 'Could not assign members'))
      setBusy(false)
    }
  }

  const q = query.trim().toLowerCase()
  const shown = people.filter((u) =>
    (!role || norm(u.employment?.designation) === norm(role)) &&
    `${u.name} ${u.employment?.department || ''} ${u.employment?.designation || ''}`.toLowerCase().includes(q))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <div className="au-ban-head">
          <span><Users size={20} /></span>
          <div>
            <h3>Assign members</h3>
            <p>{department} roles for {manager.name}’s team.</p>
          </div>
        </div>
        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}
          <select className="select" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles ({people.length})</option>
            {roles.map((r) => <option key={r.title} value={r.title}>{r.title} ({r.count})</option>)}
          </select>
          <input type="search" placeholder="Search name or designation" value={query}
            onChange={(e) => setQuery(e.target.value)} />
          <ul className="assign-list">
            {shown.map((u) => {
              const id = String(getId(u))
              const on = picked.includes(id)
              const other = managerOf(u) !== managerId && nameOf(managerOf(u))
              return (
                <li key={id}>
                  <label className={`assign-item${on ? ' assign-item--on' : ''}`}>
                    <input type="checkbox" checked={on} disabled={busy}
                      onChange={() => setPicked((l) => (on ? l.filter((x) => x !== id) : [...l, id]))} />
                    <span className="assign-item__name">
                      {u.name}{u.employment?.designation ? ` · ${u.employment.designation}` : ''}{other ? ` (now with ${other})` : ''}
                    </span>
                  </label>
                </li>
              )
            })}
            {!shown.length && <li className="muted">
              {query.trim() ? 'No account matches your search.' : `No account has ${role ? `the ${role}` : `a ${department}`} role yet. Set the department and designation in Edit profile.`}
            </li>}
          </ul>
        </div>
        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Saving…' : `Save (${picked.length})`}
          </button>
        </div>
      </form>
    </div>
  )
}
