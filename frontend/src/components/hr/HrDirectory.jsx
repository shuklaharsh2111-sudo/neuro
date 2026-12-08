import { useMemo, useState } from 'react'
import { Pencil, Search, X } from 'lucide-react'
import { getId, initialsOf } from '../admin/users/userHelpers'
import { fmtDate, statusTone } from './hrHelpers'

const STATUSES = ['Probation', 'Confirmed', 'Notice Period', 'Resigned', 'Terminated', 'Absconded']

export default function HrDirectory({ users, onEdit }) {
  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('')
  const [status, setStatus] = useState('')

  const departments = useMemo(
    () => [...new Set(users.map(u => u.employment?.department).filter(Boolean))].sort(),
    [users]
  )

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()

    return users.filter(u => {
      if (dept && u.employment?.department !== dept) return false
      if (status && u.employment?.status !== status) return false
      if (!q) return true

      return [u.name, u.email, u.employeeId, u.employment?.designation, u.employment?.department]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [users, query, dept, status])

  return (
    <section>
      <h2 className="section-title">Employee directory</h2>

      <div className="au-toolbar">
        <div className="au-search">
          <Search size={16} className="au-search-icon" aria-hidden="true" />

          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search name, email, ID, designation..."
            aria-label="Search employees"
            autoComplete="off"
          />

          {query && (
            <button
              type="button"
              className="au-search-clear"
              aria-label="Clear search"
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="hp-filters">
          <select value={dept} onChange={e => setDept(e.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>

          <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <span className="au-search-count" aria-live="polite">
            {rows.length} of {users.length}
          </span>
        </div>
      </div>

      <div className="hp-table-wrap">
        <table className="hp-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              <th>Type</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Documents</th>
              <th aria-label="Actions" />
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="hp-table__empty">
                  No employees match these filters.
                </td>
              </tr>
            )}

            {rows.map(u => {
              const emp = u.employment || {}
              const docStatus = u.verification?.status || 'Pending'

              return (
                <tr key={getId(u)} className={u.isActive ? '' : 'is-inactive'}>
                  <td>
                    <div className="hp-person">
                      <div className="au-avatar">
                        {u.avatar ? <img src={u.avatar} alt={u.name} /> : <span>{initialsOf(u.name)}</span>}
                      </div>

                      <div>
                        <strong>{u.name}</strong>
                        <small>{u.employeeId || u.email}</small>
                      </div>
                    </div>
                  </td>

                  <td>
                    <strong>{emp.department || '—'}</strong>
                    <small>{emp.designation || ''}</small>
                  </td>

                  <td>{emp.type || '—'}</td>

                  <td>
                    <span className={`hp-tag hp-tag--${statusTone(emp.status)}`}>
                      {emp.status || '—'}
                    </span>
                  </td>

                  <td>{fmtDate(emp.joiningDate || u.createdAt)}</td>

                  <td>
                    <span className={`hp-tag hp-tag--${statusTone(docStatus)}`}>{docStatus}</span>
                  </td>

                  <td className="hp-table__actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit profile"
                      aria-label={`Edit ${u.name}`}
                      onClick={() => onEdit(u)}
                    >
                      <Pencil size={15} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
