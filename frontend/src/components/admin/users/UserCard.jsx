import {
  Ban,
  CalendarDays,
  KeyRound,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users
} from 'lucide-react'
import { fmtJoined, getId, initialsOf, roleLabel } from './userHelpers'

export default function UserCard({
  user: u,
  isMe,
  reports = [],
  onEdit,
  onChangePassword,
  onToggleActive,
  onDelete
}) {
  return (
    <div className={`au-card${u.isActive ? '' : ' banned'}`}>
      <div className="au-card-top">
        <div className="au-avatar">
          {u.avatar ? <img src={u.avatar} alt={u.name} /> : <span>{initialsOf(u.name)}</span>}
        </div>

        <div className="au-id">
          <h3>
            {u.name}
            {isMe && <span className="au-you">You</span>}
            {!u.isActive && <span className="au-banned-tag">Deactivated</span>}
          </h3>

          <span className={`au-role ${u.role}`}>{roleLabel(u.role)}</span>

          {u.employeeId && <small className="au-employee-id">{u.employeeId}</small>}
        </div>
      </div>

      <div className="au-card-actions">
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
            onClick={() => onToggleActive(u)}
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

      <dl className="au-meta">
        <div>
          <dt><Mail size={14} /> Email</dt>
          <dd>{u.email}</dd>
        </div>

        <div>
          <dt><UserCheck size={14} /> Reporting Manager</dt>
          <dd>{u.manager?.name || '—'}</dd>
        </div>

        <div>
          <dt><CalendarDays size={14} /> Joined</dt>
          <dd>{fmtJoined(u.employment?.joiningDate || u.createdAt)}</dd>
        </div>

        <div>
          <dt><Users size={14} /> Department</dt>
          <dd>{u.employment?.department || '—'}</dd>
        </div>
      </dl>

      {reports.length > 0 && (
        <div className="au-companies">
          <span>Team ({reports.length})</span>

          <div>
            {reports.map(r => (
              <span key={getId(r)} className="au-chip" title={`${r.name} (${r.email})`}>
                {r.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
