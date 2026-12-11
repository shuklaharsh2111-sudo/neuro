import {
  Eye,
  Ban,
  KeyRound,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Users
} from 'lucide-react'
import { fmtJoined, getId, initialsOf, roleLabel } from './userHelpers'
import EmployeeDetailsModal from '../../hr/EmployeeDetailsModal'
import { useState } from 'react'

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

export default function UsersList({
  users,
  shown,
  query,
  me,
  todayAttendance = {},
  monthlyAttendance = {},
  onClearFilters,
  onEdit,
  onChangePassword,
  onToggleActive,
  onDelete
}) {
  const [viewUser, setViewUser] = useState(null)
  const [actionTarget, setActionTarget] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)
  const confirmToggleActive = async () => {
  if (!actionTarget || actionBusy) return

  setActionBusy(true)

  const success = await onToggleActive(actionTarget)

  setActionBusy(false)

  if (success) setActionTarget(null)
}
  if (users.length === 0) {
    return (
      <div className="au-empty">
        <Users size={30} />
        <p>No users yet. Press “Add User” to create the first one.</p>
      </div>
    )
  }

  if (shown.length === 0) {
    return (
      <div className="au-empty">
        <Search size={30} />
        <p>
          {query.trim() ? `No users match "${query.trim()}".` : 'No users in this view.'}
        </p>

        <button type="button" className="btn" onClick={onClearFilters}>
          Clear filters
        </button>
      </div>
    )
  }

  return (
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
              <th>Actions</th>
              <th aria-label="Actions" />
            </tr>
          </thead>

          <tbody>
            {shown.map(u => {
              const id = getId(u)
              const isMe = id === getId(me)
              const designation = u.employment?.designation?.trim()
              const displayRole = designation || roleLabel(u.role)
              const showRoleTag = Boolean(designation && u.role && u.role !== 'user')
              const contact = u.personal?.mobile || u.personal?.personalMobile || '—'
              const reportingManager = u.employment?.reportingManager?.name || u.manager?.name || '—'
              const joined = fmtJoined(u.employment?.joiningDate || u.createdAt)
              const monthly = monthlyAttendance[id]
              const present = monthly?.present ?? 0
              const total = monthly?.total ?? 0
              const pct = total > 0 ? Math.min(100, Math.round((present / total) * 100)) : 0
              const todayState = todayAttendance[id]

              return (
                <tr key={id} className={u.isActive ? '' : 'is-inactive'}>
                  <td>
                    <div className="au-emp-cell">
                      <div className="au-emp-avatar">
                        {u.avatar ? <img src={u.avatar} alt={u.name} /> : <span>{initialsOf(u.name)}</span>}
                      </div>

                      <div className="au-emp-info">
                        <div className="au-emp-name">
                          <strong>{u.name}</strong>
                          {isMe && <span className="au-you">You</span>}
                        </div>
                        <span className="au-emp-email">{u.email}</span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="au-role-cell">
                      <span>{displayRole}</span>
                      {showRoleTag && (
                        <span className={`au-role ${u.role}`}>{roleLabel(u.role)}</span>
                      )}
                    </div>
                  </td>

                  <td className="au-td-muted">{contact}</td>

                  <td className="au-td-muted">{reportingManager}</td>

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
                    <StatusBadge user={u} todayState={todayState} />
                  </td>

                  <td>
                    <div className="au-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="View employee details"
                        aria-label={`View details of ${u.name}`}
                        onClick={() => setViewUser(u)}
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

                      <button
                        type="button"
                        className="icon-btn"
                        title="Change password"
                        aria-label={`Change password for ${u.name}`}
                        onClick={() => onChangePassword(u)}
                      >
                        <KeyRound size={15} />
                      </button>

                      {!isMe && (
                        <button
                          type="button"
                          className={`icon-btn${u.isActive ? ' icon-btn--danger' : ''}`}
                          title={u.isActive ? 'Deactivate' : 'Reactivate'}
                          aria-label={`${u.isActive ? 'Deactivate' : 'Reactivate'} ${u.name}`}
                          onClick={() => setActionTarget(u)}
                        >
                          {u.isActive ? <Ban size={15} /> : <ShieldCheck size={15} />}
                        </button>
                      )}

                      {!isMe && (
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          title="Delete"
                          aria-label={`Delete ${u.name}`}
                          onClick={() => onDelete(u)}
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
      {viewUser && (
        <EmployeeDetailsModal
          user={viewUser}
          onClose={() => setViewUser(null)}
        />
      )}
      {actionTarget && (
        <div className="admin-action-overlay" onClick={() => !actionBusy && setActionTarget(null)}>
          <div className="admin-action-modal" onClick={e => e.stopPropagation()}>
            <div className={`admin-action-icon ${actionTarget.isActive ? 'is-deactivate' : 'is-reactivate'}`}>
              {actionTarget.isActive ? <Ban size={22} /> : <ShieldCheck size={22} />}
            </div>

            <h3>{actionTarget.isActive ? 'Deactivate Employee?' : 'Reactivate Employee?'}</h3>

            <p>
              Are you sure you want to {actionTarget.isActive ? 'deactivate' : 'reactivate'} <strong>{actionTarget.name}</strong>?
              {actionTarget.isActive
                ? ' They will no longer be able to access their account.'
                : ' They will regain access to their account.'}
            </p>

            <div className="admin-action-footer">
              <button
                type="button"
                className="admin-action-cancel"
                onClick={() => setActionTarget(null)}
                disabled={actionBusy}
              >
                Cancel
              </button>

              <button
                type="button"
                className={`admin-action-confirm ${actionTarget.isActive ? 'danger' : 'success'}`}
                onClick={confirmToggleActive}
                disabled={actionBusy}
              >
                {actionBusy
                  ? 'Please wait…'
                  : actionTarget.isActive
                    ? 'Yes, Deactivate'
                    : 'Yes, Reactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
