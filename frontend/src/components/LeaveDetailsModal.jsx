import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { LEAVE_STATUS_LABEL, leaveTypeLabel } from '../utils/leaveTypes'
import '../styles/leavedetails.css'

const longDay = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })

const stamp = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
    : '—'

const dayCount = (n) => (n === undefined || n === null ? '—' : `${n} ${n === 1 ? 'day' : 'days'}`)

// Details of one leave request. Used by the admin / HR Leave requests table and by My Attendance.
//   leave:  { leaveType, dayType, fromDate, toDate, days, reason, status, createdAt, reviewedBy: {name}, reviewedAt, employee? }
//   extraRows: [[label, node]] shown after the standard rows (e.g. task performance)
//   actions: optional node shown in the footer (e.g. Approve / Reject)
export default function LeaveDetailsModal({ leave, extraRows = [], actions = null, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!leave) return null
  const type = leave.leaveType || 'paid_sick'
  const e = leave.employee
  const range = leave.fromDate === leave.toDate ? longDay(leave.fromDate) : `${longDay(leave.fromDate)}  →  ${longDay(leave.toDate)}`

  const rows = [
    ['Leave type', <span key="t" className={`lv-type lv-type--${type}`}>{leaveTypeLabel(type)}</span>],
    ['Duration', leave.dayType === 'half' ? 'Half day' : 'Full day'],
    ['Dates', range],
    ['Days charged', dayCount(leave.days)],
    ['Applied on', stamp(leave.createdAt)],
    ...extraRows,
  ]

  return createPortal(
    <div className="lv-backdrop" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose() }}>
      <div className="lv-modal" role="dialog" aria-modal="true" aria-label="Leave details">
        <div className="lv-top">
          <div>
            <h3>Leave details</h3>
            <span className={`lv-status lv-status--${leave.status}`}>{LEAVE_STATUS_LABEL[leave.status] || leave.status}</span>
          </div>
          <button type="button" className="lv-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {e && (
          <div className="lv-person">
            <strong>{e.name}</strong>
            <span>
              {[e.employeeId, e.designation, e.department].filter(Boolean).join(' · ') || e.email}
            </span>
            {e.email && (e.employeeId || e.designation || e.department) && <span>{e.email}</span>}
          </div>
        )}

        <dl className="lv-grid">
          {rows.map(([label, value]) => (
            <div key={label} className="lv-row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="lv-block">
          <h4>Reason</h4>
          <p>{leave.reason || 'No reason provided'}</p>
        </div>

        {leave.status !== 'pending' && (
          <div className="lv-block">
            <h4>Decision</h4>
            <p>
              {LEAVE_STATUS_LABEL[leave.status]}
              {leave.reviewedBy?.name ? ` by ${leave.reviewedBy.name}` : ''}
              {leave.reviewedAt ? ` on ${stamp(leave.reviewedAt)}` : ''}
            </p>
          </div>
        )}

        {actions && <div className="lv-actions">{actions}</div>}
      </div>
    </div>,
    document.body
  )
}
