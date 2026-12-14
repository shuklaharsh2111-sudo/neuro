import { useMemo, useState } from 'react'
import { Pencil, Search, Users, X, Eye, Ban, Trash2 } from 'lucide-react'
import { fmtJoined, getId, initialsOf, roleLabel } from '../admin/users/userHelpers'
import { isActiveEmployee } from './hrHelpers'
import EmployeeDetailsModal from './EmployeeDetailsModal'

const STATUSES = ['Probation', 'Confirmed', 'Notice Period', 'Resigned', 'Terminated', 'Absconded']

function AccountActionModal({ user, action, onClose, onConfirm, loading }) {
  if (!user || !action) return null
  const isDeactivate = action === 'deactivate'
  return (
    <div className="hr-action-overlay" onClick={onClose}>
      <div className="hr-action-modal" onClick={e => e.stopPropagation()}>
        <div className="hr-action-icon">
          {isDeactivate ? <Ban size={23} /> : <Trash2 size={23} />}
        </div>
        <button className="hr-action-close" type="button" onClick={onClose}>
          <X size={18} />
        </button>
        <h3>{isDeactivate ? 'Request Account Deactivation' : 'Request Employee Deletion'}</h3>
        <p>
          Are you sure you want to send an {isDeactivate ? 'deactivation' : 'deletion'} request
          for <strong>{user.name}</strong> to Admin?
        </p>
        <span className="hr-action-note">
          Super Admin approval is required before this action takes effect.
        </span>
        <div className="hr-action-footer">
          <button type="button" className="hr-action-cancel" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="button" className="hr-action-confirm" onClick={onConfirm} disabled={loading}>
            {loading ? 'Sending...' : 'Send Request'}
          </button>
        </div>
      </div>
    </div>
  )
}

// Mirrors the admin Users table: account deactivation wins, then today's state.
function StatusBadge({ user, todayState }) {
  if (!user.isActive) {
    return <span className="au-status-pill au-status-pill--absent">DEACTIVATED</span>
  }
  if (todayState === 'online') {
    return <span className="au-status-pill au-status-pill--online">ONLINE</span>
  }
  if (todayState === 'left') {
    return <span className="au-status-pill au-status-pill--left">LEFT</span>
  }
  return <span className="au-status-pill au-status-pill--absent">ABSENT</span>
}

export default function HrDirectory({
  users,
  me,
  todayAttendance = {},
  monthlyAttendance = {},
  onEdit,
  onActionRequest
}) {
  const handleActionRequest = (id, action) => {
    if (typeof onActionRequest !== 'function') {
      setActionTarget(null)
      return
    }

    const user = users.find(u => getId(u) === id)
    if (!user) return

    setActionTarget({ user, action })
  }

  const confirmActionRequest = async () => {
    if (!actionTarget || actionLoading) return

    setActionLoading(true)

    try {
      const success = await onActionRequest(
        getId(actionTarget.user),
        actionTarget.action
      )

      if (success) setActionTarget(null)
    } finally {
      setActionLoading(false)
    }
  }
  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('')
  const [status, setStatus] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [accountTab, setAccountTab] = useState('active')

  const [actionTarget, setActionTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  const accountUsers = useMemo(() => {
    return users.filter(u => {
      const accountStatus = u.accountStatus || (u.isActive === false ? 'deactivated' : 'active')
      return accountStatus === accountTab
    })
  }, [users, accountTab])

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return accountUsers

    return accountUsers.filter(u =>
      [
        u.name,
        u.email,
        u.employeeId,
        u.role,
        u.employment?.designation,
        u.employment?.department,
        u.manager?.name,
        u.employment?.reportingManager?.name,
        u.personal?.mobile,
        u.personal?.personalMobile
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }, [accountUsers, query])


  const departments = useMemo(() => {
    const map = new Map()
    for (const u of searched) {
      const label = u.employment?.department?.trim()
      if (label) map.set(label, (map.get(label) || 0) + 1)
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label, count]) => ({ label, count }))
  }, [searched])

  const rows = useMemo(
    () =>
      searched.filter(u => {
        if (dept && u.employment?.department?.trim() !== dept) return false
        if (status && u.employment?.status !== status) return false
        return true
      }),
    [searched, dept, status]
  )

  const clearFilters = () => {
    setQuery('')
    setDept('')
    setStatus('')
  }

  const filtered = Boolean(query.trim() || dept || status)

  if (users.length === 0) {
    return (
      <div className="au-empty">
        <Users size={30} />
        <p>No workforce yet. Press “Onboard Employee” to create the first record.</p>
      </div>
    )
  }

  return (
    <>
      <div className="au-toolbar au-toolbar--wide">
        <div className="au-search au-search--wide">
          <Search size={16} className="au-search-icon" aria-hidden="true" />

          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') setQuery('')
            }}
            placeholder="Search by name, email, ID, role or department"
            aria-label="Search workforce"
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
      </div>

      <div className="hp-filter-bar">
        <div className="au-filters au-filters--pills">
          {[
            ['active', 'Active'],
            ['deactivated', 'Deactivated'],
            ['deleted', 'Deleted']
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={accountTab === key ? 'active' : ''}
              onClick={() => {
                setAccountTab(key)
                setDept('')
                setStatus('')
              }}
            >
              <span>{label}</span>
              <em>
                {users.filter(u =>
                  (u.accountStatus || (u.isActive === false ? 'deactivated' : 'active')) === key
                ).length}
              </em>
            </button>
          ))}
        </div>
      </div>

      <div className="hp-filter-bar">
        <div className="au-filters au-filters--pills">
          <button
            type="button"
            className={dept ? '' : 'active'}
            onClick={() => setDept('')}
          >
            <span>All</span>
            <em>{searched.length}</em>
          </button>

          {departments.map(item => (
            <button
              key={item.label}
              type="button"
              className={dept === item.label ? 'active' : ''}
              onClick={() => setDept(dept === item.label ? '' : item.label)}
            >
              <span>{item.label}</span>
              <em>{item.count}</em>
            </button>
          ))}
        </div>

        <div className="hp-filters">
          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label="Employment status"
          >
            <option value="">All statuses</option>
            {STATUSES.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <span className="au-search-count" aria-live="polite">
            {rows.length} of {searched.length}
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="au-empty">
          <Search size={30} />
          <p>
            {query.trim()
              ? `No workforce match "${query.trim()}".`
              : 'No workforce in this view.'}
          </p>

          {filtered && (
            <button type="button" className="btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="au-table-card">
          <div className="au-table-scroll">
            <table className="au-table">
              <thead>
                <tr>
                  <th>Workforce</th>
                  <th>ROLE</th>
                  <th>CONTACT</th>
                  <th>REPORTING MANAGER</th>
                  <th>JOINED</th>
                  <th>PRESENT THIS MONTH</th>
                  <th>TODAY</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>

              <tbody>
                {rows.map(u => {
                  const id = getId(u)
                  const isMe = id === getId(me)
                  const emp = u.employment || {}
                  const designation = emp.designation?.trim()
                  const displayRole = designation || roleLabel(u.role)
                  const department = emp.department?.trim()
                  const contact = u.personal?.mobile || u.personal?.personalMobile || '—'
                  const manager = emp.reportingManager?.name || u.manager?.name || '—'
                  const joined = fmtJoined(emp.joiningDate || u.createdAt)
                  const monthly = monthlyAttendance[id]
                  const present = monthly?.present ?? 0
                  const total = monthly?.total ?? 0
                  const pct = total > 0 ? Math.min(100, Math.round((present / total) * 100)) : 0

                  return (
                    <tr
                      key={id}
                      className={isActiveEmployee(u) ? '' : 'is-inactive'}
                    >
                      <td>
                        <div className="au-emp-cell">
                          <div className="au-emp-avatar">
                            {u.avatar
                              ? <img src={u.avatar} alt={u.name} />
                              : <span>{initialsOf(u.name)}</span>}
                          </div>

                          <div className="au-emp-info">
                            <div className="au-emp-name">
                              <strong>{u.name}</strong>
                              {isMe && <span className="au-you">You</span>}
                              {u.isActive === false && (
                                <span className="au-banned-tag">Deactivated</span>
                              )}
                            </div>
                            <span className="au-emp-email">{u.email}</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="au-role-cell">
                          <span>{displayRole}</span>
                          {department && (
                            <span className="au-role">{department}</span>
                          )}
                        </div>
                      </td>

                      <td className="au-td-muted">{contact}</td>

                      <td className="au-td-muted">{manager}</td>

                      <td className="au-td-muted au-nowrap">{joined}</td>

                      <td>
                        {u.isActive ? (
                          <div className="au-progress-cell">
                            <div className="au-progress-track" aria-hidden="true">
                              <div className="au-progress-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="au-progress-text">{present}/{total} days</span>
                          </div>
                        ) : (
                          <span className="au-td-muted">—</span>
                        )}
                      </td>

                      <td>
                        <StatusBadge user={u} todayState={todayAttendance[id]} />
                      </td>

                      <td>
                        <div className="au-row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="View employee details"
                            aria-label={`View ${u.name}`}
                            onClick={() => setSelectedEmployee(u)}
                          >
                            <Eye size={15} />
                          </button>

                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit profile"
                            aria-label={`Edit ${u.name}`}
                            onClick={() => onEdit(u)}
                          >
                            <Pencil size={15} />
                          </button>

                          {accountTab === 'active' && (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Request Deactivation"
                                aria-label={`Request deactivation for ${u.name}`}
                                onClick={() => handleActionRequest(getId(u), 'deactivate')}
                              >
                                <Ban size={15} />
                              </button>

                              <button
                                type="button"
                                className="icon-btn"
                                title="Request Delete"
                                aria-label={`Request delete for ${u.name}`}
                                onClick={() => handleActionRequest(getId(u), 'delete')}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}

                          {accountTab === 'deactivated' && (
                            <button
                              type="button"
                              className="icon-btn"
                              title="Request Delete"
                              aria-label={`Request delete for ${u.name}`}
                              onClick={() => onActionRequest(getId(u), 'delete')}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EmployeeDetailsModal
        user={selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
      />

      <AccountActionModal
        user={actionTarget?.user}
        action={actionTarget?.action}
        loading={actionLoading}
        onClose={() => {
          if (!actionLoading) setActionTarget(null)
        }}
        onConfirm={confirmActionRequest}
      />
    </>
  )
}
