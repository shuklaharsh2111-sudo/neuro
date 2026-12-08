import { CalendarClock, FileWarning, LogOut, Timer } from 'lucide-react'
import { getId } from '../admin/users/userHelpers'
import { daysUntil, dueLabel, fmtDate, isActiveEmployee, statusTone } from './hrHelpers'

const LIMIT = 6
const WINDOW_DAYS = 30

function Group({ icon: Icon, title, rows, empty, onOpen }) {
  const shown = rows.slice(0, LIMIT)

  return (
    <div className="hp-card">
      <div className="hp-card__head">
        <span className="hp-card__icon"><Icon size={16} /></span>
        <h3>{title}</h3>
        <em>{rows.length}</em>
      </div>

      {rows.length === 0 ? (
        <p className="hp-empty">{empty}</p>
      ) : (
        <ul className="hp-list">
          {shown.map(row => (
            <li key={getId(row.user)}>
              <button type="button" onClick={() => onOpen(row.user)}>
                <span className="hp-list__name">{row.user.name}</span>
                <span className="hp-list__sub">{row.detail}</span>
              </button>

              <span className={`hp-tag hp-tag--${row.tone}`}>{row.tag}</span>
            </li>
          ))}
        </ul>
      )}

      {rows.length > LIMIT && (
        <p className="hp-more">+{rows.length - LIMIT} more in the directory below</p>
      )}
    </div>
  )
}

export default function HrAttention({ users, onOpen }) {
  const active = users.filter(isActiveEmployee)

  const probation = active
    .filter(u => u.employment?.status === 'Probation')
    .map(u => ({ user: u, days: daysUntil(u.employment?.probationEndDate) }))
    .filter(r => r.days !== null && r.days <= WINDOW_DAYS)
    .sort((a, b) => a.days - b.days)
    .map(r => ({
      user: r.user,
      detail: `Ends ${fmtDate(r.user.employment.probationEndDate)}`,
      tag: dueLabel(r.days),
      tone: r.days < 0 ? 'bad' : 'warn'
    }))

  const appraisals = active
    .map(u => ({ user: u, days: daysUntil(u.payroll?.nextAppraisalDate) }))
    .filter(r => r.days !== null && r.days <= WINDOW_DAYS)
    .sort((a, b) => a.days - b.days)
    .map(r => ({
      user: r.user,
      detail: `Due ${fmtDate(r.user.payroll.nextAppraisalDate)}`,
      tag: dueLabel(r.days),
      tone: r.days < 0 ? 'bad' : 'warn'
    }))

  const docs = active
    .filter(u => (u.verification?.status || 'Pending') !== 'Verified')
    .map(u => {
      const status = u.verification?.status || 'Pending'
      return {
        user: u,
        detail: u.employment?.department || 'No department',
        tag: status,
        tone: statusTone(status)
      }
    })

  const notice = users
    .filter(u => u.employment?.status === 'Notice Period')
    .map(u => ({
      user: u,
      detail: u.employment?.designation || u.employment?.department || '—',
      tag: 'Notice Period',
      tone: 'orange'
    }))

  return (
    <section>
      <h2 className="section-title">Needs attention</h2>

      <div className="hp-grid">
        <Group
          icon={Timer}
          title="Probation ending"
          rows={probation}
          empty="No probation periods ending in the next 30 days."
          onOpen={onOpen}
        />

        <Group
          icon={FileWarning}
          title="Documents to verify"
          rows={docs}
          empty="Every employee's documents are verified."
          onOpen={onOpen}
        />

        <Group
          icon={CalendarClock}
          title="Appraisals due"
          rows={appraisals}
          empty="No appraisals due in the next 30 days."
          onOpen={onOpen}
        />

        <Group
          icon={LogOut}
          title="Serving notice"
          rows={notice}
          empty="Nobody is serving notice."
          onOpen={onOpen}
        />
      </div>
    </section>
  )
}
