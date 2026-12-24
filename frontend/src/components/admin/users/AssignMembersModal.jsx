import { useState } from 'react'
import axios from 'axios'
import { Users } from 'lucide-react'
import { api, errMsg, getId } from './userHelpers'

const managerOf = (u) => {
  const m = u.employment?.reportingManager || u.manager
  return m ? String(m._id || m.id || m) : ''
}

// Admin picks who is in a manager's team.
export default function AssignMembersModal({ manager, users, onClose, onSaved }) {
  const managerId = String(getId(manager))
  const people = users.filter((u) => String(getId(u)) !== managerId && u.role !== 'admin' && u.accountStatus !== 'deleted')
  const [picked, setPicked] = useState(() => people.filter((u) => managerOf(u) === managerId).map((u) => String(getId(u))))
  const [query, setQuery] = useState('')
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
  const shown = people.filter((u) => `${u.name} ${u.employment?.department || ''}`.toLowerCase().includes(q))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <div className="au-ban-head">
          <span><Users size={20} /></span>
          <div>
            <h3>Assign members</h3>
            <p>Choose who is in {manager.name}’s team.</p>
          </div>
        </div>
        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}
          <input type="search" placeholder="Search name or department" value={query} onChange={(e) => setQuery(e.target.value)} />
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
                      {u.name}{u.employment?.department ? ` · ${u.employment.department}` : ''}{other ? ` (now with ${other})` : ''}
                    </span>
                  </label>
                </li>
              )
            })}
            {!shown.length && <li className="muted">No people found</li>}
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
