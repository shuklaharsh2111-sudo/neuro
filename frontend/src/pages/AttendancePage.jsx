import { Fragment, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import { Check, ChevronDown, ChevronRight, RefreshCw, Search, X } from 'lucide-react'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/leavedetails.css'
import HolidayCalendar from '../components/HolidayCalendar'
import { leaveTypeLabel } from '../utils/leaveTypes'
import { roleLabel } from '../utils/roles'

const roleName = roleLabel

const api = { withCredentials: true }
const ADMIN_BASE = '/api/admin/attendance'
const REFRESH_MS = 30000
const ROLES = ['user', 'hr', 'admin']

/* ------------------------------ helpers ------------------------------ */

const errMsg = (err) => err.response?.data?.message || 'Something went wrong. Is the server running?'

// Browser-local calendar days, used only for the date pickers.
const pad = (n) => String(n).padStart(2, '0')
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return dayKey(d)
}
const currentMonth = () => dayKey(new Date()).slice(0, 7)

// Times are shown in the timezone the server used to bucket the days.
const fmtTime = (value, tz) =>
  value
    ? new Date(value).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: tz,
      })
    : '—'

const fmtMins = (mins) =>
  mins > 0 ? `${Math.floor(mins / 60)}h ${pad(mins % 60)}m` : '—'

const formatDay = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', weekday: 'short',
  })

// '12:00' -> '12:00 PM'
const fmtCutoff = (label) => {
  const [h, m] = (label || '12:00').split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`
}

// Half days count as 0.5, so show 4.5 but not 4.0
const fmtDays = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

const longDay = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  })

/* --------------------------- shared pieces --------------------------- */

const Pill = ({ tone, children }) => (
  <span className={`au-status-pill au-status-pill--${tone}`}>{children}</span>
)

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U'

// Same employee cell as the Workforce table (avatar + name + sub line).
const Person = ({ name, sub }) => (
  <div className="au-emp-cell">
    <div className="au-emp-avatar"><span>{initialsOf(name)}</span></div>
    <div className="au-emp-info">
      <div className="au-emp-name"><strong>{name}</strong></div>
      {sub && <span className="au-emp-email">{sub}</span>}
    </div>
  </div>
)

// Employee ID, name, designation and department: the first four columns of every attendance table.
const IdentityHead = () => (
  <>
    <th>Employee ID</th><th>Full name</th><th>Designation</th><th>Department</th>
  </>
)

// `nameCell` lets a table put an expand button around the name.
// `hover` adds a hover tooltip with the full text on each column.
const IdentityCells = ({ r, sub, nameCell, hover = false }) => (
  <>
    <td className="au-td-muted au-nowrap" title={hover ? `Employee ID: ${r.employeeId || '—'}` : undefined}>{r.employeeId || '—'}</td>
    <td title={hover ? [r.name, r.email].filter(Boolean).join('\n') : undefined}>{nameCell || <Person name={r.name} sub={sub ?? r.email} />}</td>
    <td className="au-td-muted" title={hover ? `Designation: ${r.designation || '—'}` : undefined}>{r.designation || '—'}</td>
    <td className="au-td-muted" title={hover ? `Department: ${r.department || '—'}` : undefined}>{r.department || '—'}</td>
  </>
)

const SubHead = ({ title, note, onRefresh, busy }) => (
  <div className="att-subhead">
    <div>
      <strong>{title}</strong>
      <span>{note}</span>
    </div>
    <button type="button" className="icon-btn" onClick={onRefresh} disabled={busy} aria-label="Refresh" title="Refresh">
      <RefreshCw size={15} className={busy ? 'spin' : ''} />
    </button>
  </div>
)

// Compact one-line summary of count badges.
// items: [label, value, tone?, title?, extra?, filterKey?]. extra is [[label, value], ...] shown inside the badge.
// When onSelect is given, badges with a filterKey are clickable and act as filters.
const Summary = ({ items, active, onSelect }) => (
  <dl className="att-summary">
    {items.map(([label, value, tone, hint, extra, key]) => {
      const clickable = Boolean(onSelect && key)
      const isActive = clickable && active === key
      const cls = [
        extra ? 'att-summary__has-extra' : '',
        clickable ? 'att-summary__btn' : '',
        isActive ? 'att-summary__active' : '',
      ].filter(Boolean).join(' ')
      return (
        <div
          key={label}
          title={hint}
          className={cls}
          {...(clickable
            ? {
                role: 'button',
                tabIndex: 0,
                'aria-pressed': isActive,
                onClick: () => onSelect(isActive && key !== 'all' ? 'all' : key),
                onKeyDown: (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(isActive && key !== 'all' ? 'all' : key)
                  }
                },
              }
            : {})}
        >
          <dd className={tone ? `att-summary__${tone}` : ''}>{value}</dd>
          <dt>{label}</dt>
          {extra && (
            <small className="att-summary__extra">
              {extra.map(([name, count]) => (
                <span key={name}>{name} <b>{count}</b></span>
              ))}
            </small>
          )}
        </div>
      )
    })}
  </dl>
)

const SearchBox = ({ value, onChange, placeholder }) => (
  <div className="search">
    <Search size={14} />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
  </div>
)

const RoleSelect = ({ value, onChange }) => (
  <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Filter by role">
    <option value="">Everyone</option>
    {ROLES.map((r) => (
      <option key={r} value={r}>{roleName(r)}</option>
    ))}
  </select>
)

const EmptyRow = ({ cols, children }) => (
  <tr><td colSpan={cols} className="table-empty">{children}</td></tr>
)

/* ------------------------------ Page ------------------------------ */

const TABS = [
  ['current', 'Today'],
  ['yesterday', 'Yesterday'],
  ['week', 'Last 7 days'],
  ['monthly', 'Monthly'],
  ['custom', 'Custom range'],
  ['leave', 'Leave requests'],
]

// `base` is the API root: admins use /api/admin/attendance, HR uses /api/hr/attendance.
export default function AttendancePage({ base = ADMIN_BASE }) {
  const [tab, setTab] = useState('current')

  return (
    <div className="admin-window att-page">
      <header className="admin-header">
        <h1>Attendance</h1>
        <div className="admin-header__right">
          <HolidayCalendar canManage />
        </div>
      </header>

      <div className="tabs att-tabs" role="tablist" aria-label="Attendance view">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tabs__tab${tab === id ? ' tabs__tab--active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'current' && <CurrentDay base={base} />}
      {['yesterday', 'week', 'monthly', 'custom'].includes(tab) && <PeriodAttendance key={tab} base={base} mode={tab} />}
      {tab === 'leave' && <LeaveRequests base={base} />}
    </div>
  )
}

/* ---------------------------- Current day ---------------------------- */

function CurrentDay({ base }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('all')

  useEffect(() => {
    let cancelled = false
    const load = () =>
      axios
        .get(`${base}/today`, api)
        .then(({ data }) => {
          if (cancelled) return
          setData(data)
          setError('')
        })
        .catch((err) => !cancelled && setError(errMsg(err)))
        .finally(() => !cancelled && setLoading(false))

    const first = setTimeout(load, 0)
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [base, reloadKey])

  const rows = useMemo(() => data?.people || [], [data])

  const counts = useMemo(() => ({
    present: rows.filter((r) => r.state !== 'absent').length,
    online: rows.filter((r) => r.state === 'online').length,
    left: rows.filter((r) => r.state === 'left').length,
    late: rows.filter((r) => r.late && !r.halfDay).length,
    half: rows.filter((r) => r.halfDay).length,
    absent: rows.filter((r) => r.state === 'absent').length,
  }), [rows])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q) && !r.email.toLowerCase().includes(q)) return false
      if (role && r.role !== role) return false
      if (status === 'present') return r.state !== 'absent'
      if (status === 'late') return r.late && !r.halfDay
      if (status === 'half') return r.halfDay
      if (status !== 'all' && r.state !== status) return false
      return true
    })
  }, [rows, query, role, status])

  const tz = data?.timeZone
  const dash = (n) => (data ? n : '–')
  const noLeave = { total: 0, approved: 0, rejected: 0 }
  const leave = { full: data?.leave?.full || noLeave, half: data?.leave?.half || noLeave }
  const absentLeave = data?.absentLeave || { sick: 0, paid: 0, unapproved: 0 }

  return (
    <>
      <SubHead
        title={longDay(data?.date || daysAgo(0))}
        note={data ? `Updated ${fmtTime(data.updatedAt, tz)} · auto-refresh 30s` : 'Loading…'}
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <Summary
        items={[
          ['Total Workforce', dash(rows.length), null, 'Active employees', null, 'all'],
          ['Workforce Present', dash(counts.present), null, 'Logged in at least once today', null, 'present'],
          [
            'Workforce Absent',
            dash(counts.absent),
            counts.absent ? 'bad' : null,
            counts.absent ? 'No login today' : 'Everyone is in',
            [['Sick leave', dash(absentLeave.sick)], ['Paid leave', dash(absentLeave.paid)], ['Unapproved leave', dash(absentLeave.unapproved)]],
            'absent',
          ],
          ['Late Remark', dash(counts.late), counts.late ? 'warn' : null, `First login after ${data?.lateAfter || '10:30'}`, null, 'late'],
          [
            'Workforce Half Day',
            dash(counts.half),
            counts.half ? 'warn' : null,
            `First login at or after ${fmtCutoff(data?.halfDayAfter)}`,
            [['Total leave', dash(leave.half.total)], ['Approved', dash(leave.half.approved)], ['Rejected', dash(leave.half.rejected)]],
            'half',
          ],
        ]}
        active={status}
        onSelect={setStatus}
      />

      <div className="att-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search by name or email" />
        <div className="att-toolbar__filters">
          <RoleSelect value={role} onChange={setRole} />
        </div>
      </div>

      <div className="au-table-card">
        <table className="au-table">
          <thead>
            <tr>
              <IdentityHead /><th>Status</th><th>First login</th><th>Last logout</th><th>Working hours</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={8}>Loading…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={8}>No one matches.</EmptyRow>}
            {shown.map((r) => (
              <tr key={r.id}>
                <IdentityCells r={r} sub={r.sessions > 1 ? `${r.sessions} sessions` : r.email} />
                <td>
                  {r.state === 'online' && <Pill tone="online">Online</Pill>}
                  {r.state === 'left' && <Pill tone="left">Signed out</Pill>}
                  {r.state === 'absent' && <Pill tone="absent">Not in yet</Pill>}
                </td>
                <td>
                  {fmtTime(r.first, tz)}
                  {r.halfDay ? <Pill tone="half">Half day</Pill> : r.late && <Pill tone="late">Late</Pill>}
                </td>
                <td>{r.state === 'online' ? <span className="muted">Active</span> : fmtTime(r.lastOut, tz)}</td>
                <td>{fmtMins(r.totalMinutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/* ------------------------------ Monthly charts ------------------------------ */

const CHART = { present: '#22a447', half: '#dfa51f', absent: '#e5484d' }

// Daily stacked bars (present / half day / absent) plus an overall donut for the month.
function MonthCharts({ rows, overviewTitle = 'Month overview', overviewNote = 'All working days', emptyText = 'No attendance data for this month.' }) {
  const { days, totals } = useMemo(() => {
    const map = new Map()
    const sum = { present: 0, half: 0, absent: 0 }
    for (const r of rows) {
      for (const d of r.daily) {
        if (!map.has(d.date)) map.set(d.date, { date: d.date, present: 0, half: 0, absent: 0 })
        map.get(d.date)[d.status] += 1
        sum[d.status] += 1
      }
    }
    return { days: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)), totals: sum }
  }, [rows])

  const grand = totals.present + totals.half + totals.absent
  const maxDay = Math.max(1, ...days.map((d) => d.present + d.half + d.absent))

  // Donut segments
  const R = 52
  const CIRC = 2 * Math.PI * R
  let offset = 0
  const segments = ['present', 'half', 'absent'].map((k) => {
    const len = grand ? (totals[k] / grand) * CIRC : 0
    const seg = { key: k, len, offset }
    offset += len
    return seg
  })
  const pct = (n) => (grand ? Math.round((n / grand) * 100) : 0)
  const LABEL = { present: 'Present', half: 'Half day', absent: 'Absent' }

  return (
    <div className="att-charts">
      <section className="att-chart att-chart--bars">
        <header>
          <strong>Daily attendance</strong>
          <span>Employees per day</span>
        </header>
        {days.length === 0 ? (
          <p className="muted att-chart__empty">{emptyText}</p>
        ) : (
          <div className="att-bars" role="img" aria-label="Daily attendance bar chart">
            {days.map((d) => {
              const total = d.present + d.half + d.absent
              return (
                <div
                  key={d.date}
                  className="att-bars__col"
                  title={`${formatDay(d.date)}\nPresent ${d.present} · Half day ${d.half} · Absent ${d.absent}`}
                >
                  <div className="att-bars__stack" style={{ height: `${(total / maxDay) * 100}%` }}>
                    {['absent', 'half', 'present'].map((k) =>
                      d[k] ? <i key={k} style={{ flex: d[k], background: CHART[k] }} /> : null
                    )}
                  </div>
                  <small>{Number(d.date.slice(8))}</small>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="att-chart att-chart--donut">
        <header>
          <strong>{overviewTitle}</strong>
          <span>{overviewNote}</span>
        </header>
        <div className="att-donut">
          <svg viewBox="0 0 140 140" role="img" aria-label="Attendance split">
            <circle cx="70" cy="70" r={R} className="att-donut__track" />
            {grand > 0 && segments.map((seg) => (
              <circle
                key={seg.key}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={CHART[seg.key]}
                strokeWidth="16"
                strokeDasharray={`${seg.len} ${CIRC - seg.len}`}
                strokeDashoffset={-seg.offset}
                transform="rotate(-90 70 70)"
              />
            ))}
            <text x="70" y="66" textAnchor="middle" className="att-donut__big">{pct(totals.present)}%</text>
            <text x="70" y="84" textAnchor="middle" className="att-donut__small">present</text>
          </svg>
          <ul className="att-legend">
            {['present', 'half', 'absent'].map((k) => (
              <li key={k}>
                <i style={{ background: CHART[k] }} />
                <span>{LABEL[k]}</span>
                <b>{totals[k]}</b>
                <em>{pct(totals[k])}%</em>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}

/* ------------------- Yesterday / Last 7 days / Monthly / Custom ------------------- */

const shortDay = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

const RANGE_NOTE = (halfLabel) =>
  `Mon–Sat counted · first login before ${fmtCutoff(halfLabel)} = full day, after = half day`

function PeriodAttendance({ base, mode }) {
  const [month, setMonthRaw] = useState(currentMonth())
  const [from, setFromRaw] = useState(daysAgo(6))
  const [to, setToRaw] = useState(daysAgo(0))
  // Custom range is only applied (and its graph only shown) after the Search button is pressed.
  const [searched, setSearched] = useState(null)
  const [role, setRoleRaw] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedId, setExpandedId] = useState('')
  const [status, setStatus] = useState('all')

  const setMonth = (v) => { if (v) { setLoading(true); setMonthRaw(v) } }
  const setFrom = (v) => { if (v) { setFromRaw(v); if (v > to) setToRaw(v) } }
  const setTo = (v) => { if (v) { setToRaw(v); if (v < from) setFromRaw(v) } }
  const runSearch = () => { setLoading(true); setSearched({ from, to }) }
  const setRole = (v) => { setLoading(true); setRoleRaw(v) }

  // The window this tab shows.
  const range = useMemo(() => {
    if (mode === 'yesterday') return { from: daysAgo(1), to: daysAgo(1) }
    if (mode === 'week') return { from: daysAgo(6), to: daysAgo(0) }
    if (mode === 'custom') return searched || { from: daysAgo(6), to: daysAgo(0) }
    return null
  }, [mode, searched])

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      const request = mode === 'monthly'
        ? axios.get(`${base}/monthly`, { ...api, params: { month, role: role || undefined } })
        : axios.get(`${base}/range`, { ...api, params: { from: range.from, to: range.to, role: role || undefined } })
      request
        .then(({ data }) => {
          if (cancelled) return
          setData(data)
          setError('')
          setExpandedId('')
        })
        .catch((err) => !cancelled && setError(errMsg(err)))
        .finally(() => !cancelled && setLoading(false))
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [base, mode, month, range, role, reloadKey])

  const rows = useMemo(() => data?.rows || [], [data])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) =>
      [r.name, r.email, r.employeeId, r.designation, r.department].some((v) => (v || '').toLowerCase().includes(q))
    )
  }, [rows, query])

  const singleDay = mode !== 'monthly' && range && range.from === range.to
  const tz = data?.timeZone

  // Same badges as the Today tab, counted over this tab's days (person-days) for the people shown.
  const counts = useMemo(() => {
    const leaves = shown.flatMap((r) => r.leaves || [])
    const full = leaves.filter((l) => l.dayType === 'full')
    const halfLeaves = leaves.filter((l) => l.dayType === 'half')
    const approvedOfType = (type) => full.filter((l) => l.status === 'approved' && l.leaveType === type).length
    return {
      employees: shown.length,
      present: shown.reduce((sum, r) => sum + r.fullDays + r.halfDays, 0),
      absent: shown.reduce((sum, r) => sum + r.absentDays, 0),
      late: shown.reduce((sum, r) => sum + r.daily.filter((d) => d.late && d.status !== 'half').length, 0),
      half: shown.reduce((sum, r) => sum + r.halfDays, 0),
      absentLeave: {
        sick: approvedOfType('paid_sick'),
        paid: approvedOfType('privileged'),
        unapproved: full.filter((l) => l.status !== 'approved').length,
      },
      halfLeave: {
        total: halfLeaves.length,
        approved: halfLeaves.filter((l) => l.status === 'approved').length,
        rejected: halfLeaves.filter((l) => l.status === 'rejected').length,
      },
    }
  }, [shown])

  // Last 7 days, Monthly and Custom range show every badge as a percentage of all working person-days
  // (each employee's working days in the period, added up). The raw count stays in the hover text.
  const asPercent = mode === 'week' || mode === 'monthly' || mode === 'custom'
  const totalDays = useMemo(() => shown.reduce((sum, r) => sum + r.daily.length, 0), [shown])
  const pctOf = (n) => (totalDays ? `${Math.round((n / totalDays) * 1000) / 10}%` : '0%')
  const show = (n) => (asPercent ? pctOf(n) : n)
  const withCount = (hint, n) => (asPercent ? `${hint} · ${n} of ${totalDays} working days` : hint)

  // Clicking a badge keeps only the people who have at least one such day in this period.
  const tableRows = useMemo(() => {
    if (status === 'present') return shown.filter((r) => r.fullDays + r.halfDays > 0)
    if (status === 'absent') return shown.filter((r) => r.absentDays > 0)
    if (status === 'late') return shown.filter((r) => r.daily.some((d) => d.late && d.status !== 'half'))
    if (status === 'half') return shown.filter((r) => r.halfDays > 0)
    return shown
  }, [shown, status])

  const monthLabel = new Date(`${month}-15T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  const title =
    mode === 'monthly' ? `${monthLabel} Attendance`
    : mode === 'yesterday' ? longDay(range.from)
    : mode === 'week' ? `Last 7 days · ${shortDay(range.from)} – ${shortDay(range.to)}`
    : singleDay ? longDay(range.from)
    : `${shortDay(range.from)} – ${shortDay(range.to)}`

  const cols = 8
  const detailLabel = mode === 'monthly' ? monthLabel : `${shortDay(range?.from || `${month}-01`)}${singleDay ? '' : ` – ${shortDay(range.to)}`}`

  return (
    <>
      <SubHead
        title={title}
        note={RANGE_NOTE(data?.halfDayAfter)}
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      {mode === 'monthly' && <MonthCharts rows={shown} />}
      {mode === 'week' && !singleDay && (
        <MonthCharts
          rows={shown}
          overviewTitle="Last 7 days overview"
          overviewNote="All working days"
          emptyText="No attendance data for the last 7 days."
        />
      )}
      {mode === 'custom' && searched && !singleDay && (
        <MonthCharts
          rows={shown}
          overviewTitle="Selected range overview"
          overviewNote={`${shortDay(searched.from)} – ${shortDay(searched.to)}`}
          emptyText="No attendance data for this range."
        />
      )}

      {(mode !== 'custom' || searched) && (
        <Summary
          items={[
            [
              'Total Workforce',
              asPercent ? (counts.employees ? '100%' : '0%') : counts.employees,
              null,
              asPercent ? `Active employees · ${counts.employees} employees, ${totalDays} working days` : 'Active employees',
              null,
              'all',
            ],
            ['Workforce Present', show(counts.present), null, withCount(singleDay ? 'Logged in at least once' : 'Days with at least one login, added up for everyone', counts.present), null, 'present'],
            [
              'Workforce Absent',
              show(counts.absent),
              counts.absent ? 'bad' : null,
              withCount(singleDay ? 'No login on this day' : 'Working days with no login, added up for everyone', counts.absent),
              [['Sick leave', counts.absentLeave.sick], ['Paid leave', counts.absentLeave.paid], ['Unapproved leave', counts.absentLeave.unapproved]],
              'absent',
            ],
            ['Late Remark', show(counts.late), counts.late ? 'warn' : null, withCount(`First login after ${data?.lateAfter || '10:30'}`, counts.late), null, 'late'],
            [
              'Workforce Half Day',
              show(counts.half),
              counts.half ? 'warn' : null,
              withCount(`First login at or after ${fmtCutoff(data?.halfDayAfter)}`, counts.half),
              [['Total leave', counts.halfLeave.total], ['Approved', counts.halfLeave.approved], ['Rejected', counts.halfLeave.rejected]],
              'half',
            ],
          ]}
          active={status}
          onSelect={setStatus}
        />
      )}

      <div className="att-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, ID, department…" />
        <div className="att-toolbar__filters">
          {mode === 'monthly' && (
            <div className="date-nav date-nav--flush">
              <input
                type="month"
                className="date-nav__input"
                value={month}
                max={currentMonth()}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Select month"
              />
            </div>
          )}
          {mode === 'custom' && (
            <div className="date-nav date-nav--flush att-range">
              <label>From
                <input type="date" className="date-nav__input" value={from} max={daysAgo(0)} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label>To
                <input type="date" className="date-nav__input" value={to} min={from} max={daysAgo(0)} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
          )}
          {mode === 'custom' && (
            <button type="button" className="btn btn--primary" onClick={runSearch} disabled={loading && !!searched}>
              <Search size={14} /> Search
            </button>
          )}
          <RoleSelect value={role} onChange={setRole} />
        </div>
      </div>

      <div className="au-table-card">
        <table className="au-table">
          <thead>
            <tr>
              <IdentityHead />
              {singleDay ? (
                <><th>Status</th><th>First login</th><th>Last logout</th><th>Working hours</th></>
              ) : (
                <><th>Working Days</th><th>Half Days</th><th>Absent Days</th><th aria-label="Show daily details" /></>
              )}
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={cols}>Loading attendance…</EmptyRow>}
            {data && tableRows.length === 0 && <EmptyRow cols={cols}>No employees found.</EmptyRow>}
            {tableRows.map((r) => {
              if (singleDay) {
                const d = r.daily[0]
                return (
                  <tr key={r.id}>
                    <IdentityCells r={r} />
                    <td>
                      {!d && <span className="muted">No working day</span>}
                      {d?.status === 'present' && <Pill tone="online">Present</Pill>}
                      {d?.status === 'half' && <Pill tone="half">Half day</Pill>}
                      {d?.status === 'absent' && <Pill tone="absent">Absent</Pill>}
                    </td>
                    <td>{fmtTime(d?.firstLogin, tz)}</td>
                    <td>{fmtTime(d?.lastLogout, tz)}</td>
                    <td>{fmtMins(d?.minutes || 0)}</td>
                  </tr>
                )
              }
              const expanded = expandedId === r.id
              return (
                <Fragment key={r.id}>
                  <tr className={expanded ? 'row--open' : ''}>
                    <IdentityCells r={r} />
                    <td>{fmtDays(r.workingDays)}</td>
                    <td className={r.halfDays > 0 ? 'att-warn' : 'muted'}>{r.halfDays}</td>
                    <td className={r.absentDays > 0 ? 'att-bad' : 'muted'}>{r.absentDays}</td>
                    <td className="att-expand-cell">
                      <button
                        type="button"
                        className="expand-btn expand-btn--end"
                        aria-expanded={expanded}
                        aria-label={`${expanded ? 'Hide' : 'Show'} daily details for ${r.name}`}
                        title={expanded ? 'Hide daily details' : 'Show daily details'}
                        onClick={() => setExpandedId(expanded ? '' : r.id)}
                      >
                        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </button>
                    </td>
                  </tr>

                  {expanded && (
                    <tr className="row--detail">
                      <td colSpan={cols}>
                        <div className="att-detail">
                          <strong>{r.name} · {detailLabel}</strong>
                          <div className="au-table-card">
                            <table className="au-table">
                              <thead>
                                <tr><th>Date</th><th>Status</th><th>First Login</th><th>Last Logout</th><th>Working hours</th></tr>
                              </thead>
                              <tbody>
                                {r.daily.length === 0 && <EmptyRow cols={5}>No working days in this period.</EmptyRow>}
                                {r.daily.map((d) => (
                                  <tr key={d.date}>
                                    <td>{formatDay(d.date)}</td>
                                    <td>
                                      <Pill tone={d.status === 'present' ? 'online' : d.status === 'half' ? 'half' : 'absent'}>
                                        {d.status === 'present' ? 'Present' : d.status === 'half' ? 'Half day' : 'Absent'}
                                      </Pill>
                                    </td>
                                    <td>{fmtTime(d.firstLogin, tz)}</td>
                                    <td>{fmtTime(d.lastLogout, tz)}</td>
                                    <td>{fmtMins(d.minutes)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

/* ---------------------------- Leave requests ---------------------------- */

const LEAVE_TONE = { pending: 'left', approved: 'online', rejected: 'absent' }
const LEAVE_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }

// Performance from approved/total tasks: under 50% = Poor, 50% to under 75% = Average, 75% and above = Good.
const performanceOf = ({ approved = 0, total = 0 } = {}) => {
  if (!total) return { label: 'No tasks', tone: 'left', pct: null }
  const pct = Math.round((approved / total) * 100)
  const ratio = approved / total
  if (ratio < 0.5) return { label: 'Poor', tone: 'absent', pct }
  if (ratio < 0.75) return { label: 'Average', tone: 'left', pct }
  return { label: 'Good', tone: 'online', pct }
}

const stampOf = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
    : '—'

const leaveDates = (l) =>
  l.fromDate === l.toDate ? shortDay(l.fromDate) : `${shortDay(l.fromDate)} – ${shortDay(l.toDate)}`

// Decisions in the order they happened: applied, then each approve / reject with who and when.
function LeaveTimeline({ leave }) {
  const steps = [
    { key: 'applied', label: 'Applied', tone: 'left', by: leave.employee?.name, at: leave.createdAt },
    ...(leave.history || []).map((h, i) => ({
      key: `${h.status}-${i}`,
      label: LEAVE_LABEL[h.status] || h.status,
      tone: LEAVE_TONE[h.status] || 'left',
      by: h.by,
      at: h.at,
    })),
  ]
  return (
    <div className="att-detail">
      <strong>{leave.employee?.name} · leave history</strong>
      <ol className="lv-timeline">
        {steps.map((st, i) => (
          <li key={st.key} className={i === steps.length - 1 ? 'is-current' : ''}>
            <i className={`lv-timeline__dot lv-timeline__dot--${st.tone}`} />
            <div>
              <Pill tone={st.tone}>{st.label}</Pill>
              <span className="lv-timeline__who">{st.by ? `by ${st.by}` : 'by —'}</span>
              <time className="lv-timeline__at">{stampOf(st.at)}</time>
            </div>
          </li>
        ))}
        {(leave.history || []).length === 0 && (
          <li className="lv-timeline__none"><span className="muted">No decision yet.</span></li>
        )}
      </ol>
    </div>
  )
}

// Second click: nothing is saved until the reviewer confirms here.
function ConfirmDecision({ leave, next, busy, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const name = leave.employee?.name || 'this employee'
  const options = next ? [next] : ['approved', 'rejected']
  const summary = `${leaveTypeLabel(leave.leaveType)} · ${leave.dayType === 'half' ? 'Half day' : 'Full day'} · ${leaveDates(leave)}`

  return createPortal(
    <div className="lv-backdrop" onMouseDown={(ev) => { if (ev.target === ev.currentTarget && !busy) onCancel() }}>
      <div className="lv-modal lv-confirm" role="alertdialog" aria-modal="true" aria-label="Confirm leave decision">
        <h3>{next ? `Change to ${LEAVE_LABEL[next]}?` : 'Approve or reject this leave?'}</h3>
        <p className="lv-confirm__who"><strong>{name}</strong><span>{summary}</span></p>
        <p className="lv-confirm__note">
          {next
            ? `This leave is currently ${LEAVE_LABEL[leave.status].toLowerCase()}. Your name and the time will be recorded in its history.`
            : 'Please confirm your decision. Your name and the time will be recorded in its history.'}
        </p>
        <div className="lv-actions">
          <button type="button" className="lv-btn" onClick={onCancel} disabled={busy}>Cancel</button>
          {options.map((o) => (
            <button
              key={o}
              type="button"
              className={`lv-btn ${o === 'approved' ? 'lv-btn--ok' : 'lv-btn--no'}`}
              disabled={busy}
              onClick={() => onConfirm(o)}
            >
              {o === 'approved' ? <Check size={15} /> : <X size={15} />} {busy ? 'Saving…' : o === 'approved' ? 'Yes, approve' : 'Yes, reject'}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body
  )
}

function LeaveRequests({ base }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [status, setStatus] = useState('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState('')
  const [confirm, setConfirm] = useState(null) // { leave, next } waiting for the second click
  const [expandedId, setExpandedId] = useState('') // leave whose decision history is open

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      axios
        .get(`${base}/leaves`, api)
        .then(({ data }) => {
          if (cancelled) return
          setData(data)
          setError('')
        })
        .catch((err) => !cancelled && setError(errMsg(err)))
        .finally(() => !cancelled && setLoading(false))
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [base, reloadKey])

  const leaves = useMemo(() => data?.leaves || [], [data])
  const counts = data?.counts || { pending: 0, approved: 0, rejected: 0 }
  const total = counts.pending + counts.approved + counts.rejected

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return leaves.filter((l) => {
      if (status !== 'all' && l.status !== status) return false
      if (!q) return true
      const e = l.employee
      return [e.name, e.email, e.employeeId, e.designation, e.department, l.reason, leaveTypeLabel(l.leaveType)].some((v) => (v || '').toLowerCase().includes(q))
    })
  }, [leaves, status, query])

  const review = async (id, next) => {
    setBusyId(id)
    try {
      await axios.patch(`${base}/leaves/${id}`, { status: next }, api)
      setConfirm(null)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <SubHead
        title="Leave requests"
        note="Approve or reject leave; approved and rejected counts feed the Today tab"
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <Summary
        items={[
          ['All requests', data ? total : '–', null, 'Every leave request', null, 'all'],
          ['Pending', data ? counts.pending : '–', counts.pending ? 'warn' : null, 'Waiting for a decision', null, 'pending'],
          ['Approved', data ? counts.approved : '–', 'good', 'Approved leave', null, 'approved'],
          ['Rejected', data ? counts.rejected : '–', counts.rejected ? 'bad' : null, 'Rejected leave', null, 'rejected'],
        ]}
        active={status}
        onSelect={setStatus}
      />

      <div className="att-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, ID, department…" />
      </div>

      <div className="au-table-card">
        <table className="au-table">
          <thead>
            <tr>
              <IdentityHead />
              <th>Leave type</th><th>Leave</th><th>Reason</th><th>Task Status</th><th>Performance Status</th><th>Status</th><th>Action</th><th aria-label="Show decision history" />
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={12}>Loading leave requests…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={12}>No leave requests.</EmptyRow>}
            {shown.map((l) => {
              const perf = performanceOf(l.taskStatus)
              const tasksDone = l.taskStatus?.approved ?? 0
              const tasksAll = l.taskStatus?.total ?? 0
              const tips = {
                type: `Leave type: ${leaveTypeLabel(l.leaveType)}`,
                leave: [
                  `Duration: ${l.dayType === 'half' ? 'Half day' : 'Full day'}`,
                  `Dates: ${leaveDates(l)}`,
                  `Days charged: ${l.days ?? '—'}`,
                  `Applied on: ${stampOf(l.createdAt)}`,
                ].join('\n'),
                reason: l.reason || 'No reason provided',
                tasks: `${tasksDone} of ${tasksAll} tasks approved`,
                perf: perf.pct === null ? perf.label : `${perf.label} (${perf.pct}% approved)`,
                status: [
                  `Status: ${LEAVE_LABEL[l.status]}`,
                  l.status !== 'pending'
                    ? `${LEAVE_LABEL[l.status]}${l.reviewedBy?.name ? ` by ${l.reviewedBy.name}` : ''}${l.reviewedAt ? ` on ${stampOf(l.reviewedAt)}` : ''}`
                    : 'Waiting for a decision',
                ].join('\n'),
              }
              const expanded = expandedId === l.id
              return (
              <Fragment key={l.id}>
              <tr className={expanded ? 'row--open' : ''}>
                <IdentityCells r={l.employee} hover />
                <td title={tips.type}><span className={`lv-type lv-type--${l.leaveType}`}>{leaveTypeLabel(l.leaveType)}</span></td>
                <td title={tips.leave}>
                  <div className="att-leave">
                    <strong>{l.dayType === 'half' ? 'Half day' : 'Full day'}</strong>
                    <span>{leaveDates(l)}</span>
                  </div>
                </td>
                <td className="au-td-muted att-reason" title={tips.reason}>{l.reason || '—'}</td>
                <td title={tips.tasks}>
                  <div className="att-leave att-tasks">
                    <strong>{l.taskStatus?.approved ?? 0}/{l.taskStatus?.total ?? 0}</strong>
                    <span>approved</span>
                  </div>
                </td>
                <td title={tips.perf}>
                  <Pill tone={perf.tone}>{perf.label}</Pill>
                  {perf.pct !== null && <small className="au-td-muted att-by">{perf.pct}% approved</small>}
                </td>
                <td title={tips.status}>
                  <Pill tone={LEAVE_TONE[l.status]}>{LEAVE_LABEL[l.status]}</Pill>
                  {l.reviewedBy && <small className="au-td-muted att-by">by {l.reviewedBy.name}</small>}
                </td>
                <td>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={l.status === 'approved'}
                    aria-label={l.status === 'pending' ? 'Decide leave' : `Leave is ${LEAVE_LABEL[l.status]}. Click to change`}
                    className={`att-switch att-switch--${l.status}${busyId === l.id ? ' is-busy' : ''}`}
                    title={l.status === 'pending' ? 'Click to approve or reject' : `${LEAVE_LABEL[l.status]} · click to change`}
                    disabled={busyId === l.id}
                    onClick={() => setConfirm({ leave: l, next: l.status === 'approved' ? 'rejected' : l.status === 'rejected' ? 'approved' : null })}
                  >
                    <X size={13} className="att-switch__ico att-switch__ico--no" aria-hidden="true" />
                    <Check size={13} className="att-switch__ico att-switch__ico--ok" aria-hidden="true" />
                    <span className="att-switch__knob" aria-hidden="true">
                      {l.status === 'approved' && <Check size={14} />}
                      {l.status === 'rejected' && <X size={14} />}
                    </span>
                  </button>
                </td>
                <td className="att-expand-cell">
                  <button
                    type="button"
                    className="expand-btn expand-btn--end"
                    aria-expanded={expanded}
                    aria-label={`${expanded ? 'Hide' : 'Show'} decision history for ${l.employee.name}`}
                    title={expanded ? 'Hide history' : 'Show who approved / rejected, and when'}
                    onClick={() => setExpandedId(expanded ? '' : l.id)}
                  >
                    {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                </td>
              </tr>
              {expanded && (
                <tr className="row--detail">
                  <td colSpan={12}>
                    <LeaveTimeline leave={l} />
                  </td>
                </tr>
              )}
              </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {confirm && (
        <ConfirmDecision
          leave={confirm.leave}
          next={confirm.next}
          busy={busyId === confirm.leave.id}
          onCancel={() => setConfirm(null)}
          onConfirm={(status) => review(confirm.leave.id, status)}
        />
      )}
    </>
  )
}
