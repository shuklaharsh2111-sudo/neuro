import {
  Eye,
  Ban,
  KeyRound,
  Briefcase,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Users
} from 'lucide-react'
import { DOCUMENT_TYPES, countAttachedDocs, fmtJoined, getId, initialsOf, roleLabel } from './userHelpers'
import EmployeeDetailsModal from '../../hr/EmployeeDetailsModal'
import { useState } from 'react'
import { MAX_CS_BRANDS, isClientServicingDept } from '../../../utils/roles'

function StatusBadge({ user, todayState }) {
  if (user.accountStatus === 'deleted') {
    return (
      <>
        <span className="au-status-pill au-status-pill--absent">DELETED</span>
        {user.purgeAt && <small className="au-td-muted" style={{ display: 'block', marginTop: 4 }}>Removed for good on {fmtJoined(user.purgeAt)}</small>}
        {user.statusReason && <small className="au-td-muted" style={{ display: 'block', marginTop: 4 }}>Reason: {user.statusReason}</small>}
      </>
    )
  }
  if (!user.isActive) {
    return (
      <>
        <span className="au-status-pill au-status-pill--absent">DEACTIVATED</span>
        {user.statusReason && <small className="au-td-muted" style={{ display: 'block', marginTop: 4 }}>Reason: {user.statusReason}</small>}
      </>
    )
  }
  // Enabled account: Active if they have signed in today (still online or already signed out), otherwise Inactive.
  if (todayState === 'online' || todayState === 'left') {
    return <span className="au-status-pill au-status-pill--online" title="Signed in today">ACTIVE</span>
  }
  return <span className="au-status-pill au-status-pill--left" title="Not signed in today">INACTIVE</span>
}

function BgvBadge({ status }) {
  const value = status || 'Pending'
  const tone = /^verified/i.test(value)
    ? 'online'
    : /progress|^verify/i.test(value)
      ? 'left'
      : 'absent'
  const text = /^verified/i.test(value) ? 'Verified' : /^verify/i.test(value) ? 'In Progress' : value

  return <span className={`au-status-pill au-status-pill--${tone}`}>{text.toUpperCase()}</span>
}

export default function UsersList({
  users,
  shown,
  query,
  me,
  todayAttendance = {},
  onClearFilters,
  onEdit,
  onChangePassword,
  onRequestAction,
  onAssign,
  canEdit = true,
  canChangePassword = true,
  direct = false,
  detailsApiBase
}) {
  const [viewUser, setViewUser] = useState(null)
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
              <th>EMPLOYEE ID</th>
              <th>FULL NAME</th>
              <th>DESIGNATION</th>
              <th>DEPARTMENT</th>
              <th>EMP DOCS</th>
              <th>BGV STATUS</th>
              <th>ASSETS</th>
              <th>JOINED</th>
              <th>STATUS</th>
              <th>Actions</th>
              {onAssign && <th>ASSIGN</th>}
            </tr>
          </thead>

          <tbody>
            {shown.map(u => {
              const id = getId(u)
              const isMe = id === getId(me)
              const isDeleted = u.accountStatus === 'deleted'
              const designation = u.employment?.designation?.trim()
              const displayRole = designation || roleLabel(u.role)
              const showRoleTag = Boolean(designation && u.role && u.role !== 'user')
              const joined = fmtJoined(u.employment?.joiningDate || u.createdAt)
              const todayState = todayAttendance[id]
              const attachedDocs = countAttachedDocs(u)
              const assetCount = (u.assets || []).length

              return (
                <tr key={id} className={u.isActive && !isDeleted ? '' : 'is-inactive'}>
                  <td className="au-td-muted au-nowrap">{u.employeeId || '—'}</td>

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

                  <td className="au-td-muted">{u.employment?.department?.trim() || '—'}</td>

                  <td className="au-nowrap">{attachedDocs}/{DOCUMENT_TYPES.length}</td>

                  <td><BgvBadge status={u.verification?.status} /></td>

                  <td className="au-nowrap">{assetCount}</td>

                  <td className="au-td-muted au-nowrap">{joined}</td>

                  <td>
                    <StatusBadge user={u} todayState={todayState} />
                    {u.pendingAction && (
                      <span className="au-status-pill au-status-pill--left" style={{ display: 'inline-block', marginTop: 4 }}>
                        PENDING: {u.pendingAction.toUpperCase()}
                      </span>
                    )}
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
                      {canEdit && !isDeleted && (
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit profile"
                          aria-label={`Edit ${u.name}`}
                          onClick={() => onEdit(u)}
                        >
                          <Pencil size={15} />
                        </button>
                      )}

                      {canChangePassword && !isDeleted && (
                        <button
                          type="button"
                          className="icon-btn"
                          title="Change password"
                          aria-label={`Change password for ${u.name}`}
                          onClick={() => onChangePassword(u)}
                        >
                          <KeyRound size={15} />
                        </button>
                      )}

                      {!isMe && !isDeleted && (
                        <button
                          type="button"
                          className={`icon-btn${u.isActive ? ' icon-btn--danger' : ''}`}
                          title={u.pendingAction ? 'A request is already waiting for Super Admin approval' : u.isActive ? (direct ? 'Deactivate account' : 'Request deactivation') : (direct ? 'Reactivate account' : 'Request reactivation')}
                          aria-label={`${u.isActive ? 'Deactivate' : 'Reactivate'} ${u.name}`}
                          disabled={Boolean(u.pendingAction)}
                          onClick={() => onRequestAction(u, u.isActive ? 'deactivate' : 'reactivate')}
                        >
                          {u.isActive ? <Ban size={15} /> : <ShieldCheck size={15} />}
                        </button>
                      )}

                      {!isMe && !isDeleted && (
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          title={u.pendingAction ? 'A request is already waiting for Super Admin approval' : (direct ? 'Delete account' : 'Request deletion')}
                          aria-label={`Delete ${u.name}`}
                          disabled={Boolean(u.pendingAction)}
                          onClick={() => onRequestAction(u, 'delete')}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>

                  {onAssign && (
                    <td className="au-nowrap">
                      {isClientServicingDept(u.employment?.department) && !isDeleted ? (
                        <button
                          type="button"
                          className="au-assign-btn"
                          title="Assign brands to this Client Servicing user"
                          aria-label={`Assign brands to ${u.name}`}
                          onClick={() => onAssign(u)}
                        >
                          <Briefcase size={13} />
                          Assign
                          <em>{(u.responsibilities?.assignedBrands || []).length}/{MAX_CS_BRANDS}</em>
                        </button>
                      ) : (
                        <span className="au-td-muted">—</span>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {viewUser && (
        <EmployeeDetailsModal
          user={viewUser}
          apiBase={detailsApiBase}
          onClose={() => setViewUser(null)}
        />
      )}
    </div>
  )
}

