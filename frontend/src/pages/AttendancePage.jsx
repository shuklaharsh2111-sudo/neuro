import { Fragment, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react'
import '../styles/admin.css'
import { roleLabel } from '../utils/roles'
import PresentToday from '../components/PresentToday'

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

const fmtDuration = (start, end) => {
  const mins = Math.max(0, Math.round(((end ? new Date(end) : new Date()) - new Date(start)) / 60000))
  if (mins < 1) return '<1m'
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${pad(mins % 60)}m` : `${mins}m`
}

const formatAverageTime = (minutes) => {
  if (minutes === null || minutes === undefined) return '—'
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`
}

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

const Pill = ({ tone, children }) => <span className={`badge badge--${tone}`}>{children}</span>

const Person = ({ name, sub }) => (
  <div className="user-cell">
    <div>
      <p className="user-cell__name">{name}</p>
      {sub && <p className="user-cell__email">{sub}</p>}
    </div>
  </div>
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

// Compact one-line summary instead of a grid of cards. items: [label, value, tone?, title?]
const Summary = ({ items }) => (
  <dl className="att-summary">
    {items.map(([label, value, tone, hint]) => (
      <div key={label} title={hint}>
        <dd className={tone ? `att-summary__${tone}` : ''}>{value}</dd>
        <dt>{label}</dt>
      </div>
    ))}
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
  ['present', 'Present today'],
  ['history', 'History'],
  ['monthly', 'Monthly'],
]

// `base` is the API root: admins use /api/admin/attendance, HR uses /api/hr/attendance.
export default function AttendancePage({ base = ADMIN_BASE }) {
  const [tab, setTab] = useState('current')

  return (
    <div className="admin-window att-page">
      <header className="admin-header">
        <h1>Attendance</h1>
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
      {tab === 'present' && <PresentToday base={base} />}
      {tab === 'history' && <DayHistory base={base} />}
      {tab === 'monthly' && <MonthlyAttendance base={base} />}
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
      if (status === 'late') return r.late && !r.halfDay
      if (status === 'half') return r.halfDay
      if (status !== 'all' && r.state !== status) return false
      return true
    })
  }, [rows, query, role, status])

  const chips = [
    ['all', 'All', rows.length],
    ['online', 'Online', counts.online],
    ['left', 'Signed out', counts.left],
    ['late', 'Late', counts.late],
    ['half', 'Half day', counts.half],
    ['absent', 'Not in yet', counts.absent],
  ]

  const tz = data?.timeZone
  const dash = (n) => (data ? n : '–')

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
          ['Present', dash(counts.present), null, 'Logged in at least once today'],
          ['LoggedIn workforce', dash(counts.online), 'good', 'Active in the last 5 min'],
          [`Late after ${data?.lateAfter || '10:30'}`, dash(counts.late), counts.late ? 'warn' : null, 'First login after cut-off'],
          [`Half day (${fmtCutoff(data?.halfDayAfter)}+)`, dash(counts.half), counts.half ? 'warn' : null, 'First login at or after the half-day cut-off'],
          ['Not in yet', dash(counts.absent), counts.absent ? 'bad' : null, counts.absent ? 'No login today' : 'Everyone is in'],
        ]}
      />

      

      <div className="att-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search by name or email" />
        <RoleSelect value={role} onChange={setRole} />
        <div className="chips">
          {chips.map(([k, label, n]) => (
            <button key={k} type="button" className={status === k ? 'chips__chip--active' : ''} onClick={() => setStatus(k)}>
              {label}<em>{n}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table className="user-table">
          <thead>
            <tr>
              <th>Workforce</th><th>Role</th><th>Status</th><th>First login</th><th>Last logout</th><th>Working hours</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={6}>Loading…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={6}>No one matches.</EmptyRow>}
            {shown.map((r) => (
              <tr key={r.id}>
                <td>
                  <Person name={r.name} sub={r.sessions > 1 ? `${r.sessions} sessions` : r.email} />
                </td>
                <td className="muted">{roleName(r.role)}</td>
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

/* ------------------------------ History ------------------------------ */

function DayHistory({ base }) {
  const [date, setDateRaw] = useState(daysAgo(1))
  const [role, setRoleRaw] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedId, setExpandedId] = useState('')
  const today = daysAgo(0)

  const setDate = (v) => { if (v) { setLoading(true); setDateRaw(v) } }
  const setRole = (v) => { setLoading(true); setRoleRaw(v) }
  const shiftDay = (n) => {
    const d = new Date(`${date}T12:00:00`)
    d.setDate(d.getDate() + n)
    setDate(dayKey(d))
  }

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      axios
        .get(`${base}/history`, { ...api, params: { date, role: role || undefined } })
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
  }, [base, date, role, reloadKey])

  const people = useMemo(() => data?.people || [], [data])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q
      ? people.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
      : people
  }, [people, query])

  const stats = useMemo(() => ({
    sessions: shown.reduce((sum, p) => sum + p.sessions.length, 0),
    people: shown.length,
    open: shown.reduce((sum, p) => sum + p.sessions.filter((s) => !s.logoutAt).length, 0),
  }), [shown])

  const tz = data?.timeZone

  return (
    <>
      <SubHead
        title={longDay(date)}
        note="Sessions merged per person · time between logout and next login is not counted"
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="att-toolbar">
        <div className="date-nav date-nav--flush">
          <button type="button" className="icon-btn" onClick={() => shiftDay(-1)} aria-label="Previous day">
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            className="date-nav__input"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Date"
          />
          <button type="button" className="icon-btn" onClick={() => shiftDay(1)} disabled={date >= today} aria-label="Next day">
            <ChevronRight size={18} />
          </button>
        </div>
        <RoleSelect value={role} onChange={setRole} />
        <SearchBox value={query} onChange={setQuery} placeholder="Search by name or email" />
        <div className="chips">
          <button type="button" className={date === today ? 'chips__chip--active' : ''} onClick={() => setDate(today)}>Today</button>
          <button type="button" className={date === daysAgo(1) ? 'chips__chip--active' : ''} onClick={() => setDate(daysAgo(1))}>Yesterday</button>
        </div>
      </div>

      <Summary
        items={[
          ['Sessions', stats.sessions, null, 'Logins on this day'],
          ['People', stats.people, null, 'Different employees'],
          ['No logout yet', stats.open, stats.open ? 'warn' : null, 'Never signed out'],
        ]}
      />

      <div className="table-wrap">
        <table className="user-table">
          <thead>
            <tr>
              <th>Workforce</th><th>Role</th><th>First login</th><th>Last logout</th><th>Working hours</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={5}>Loading…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={5}>No sessions on this day.</EmptyRow>}
            {shown.map((p) => {
              const id = String(p.userId)
              const expanded = expandedId === id
              const many = p.sessions.length > 1
              return (
                <Fragment key={id}>
                  <tr className={expanded ? 'row--open' : ''}>
                    <td>
                      {many ? (
                        <button
                          type="button"
                          className="expand-btn"
                          aria-expanded={expanded}
                          onClick={() => setExpandedId(expanded ? '' : id)}
                        >
                          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          <Person name={p.name} sub={`${p.sessions.length} sessions merged`} />
                        </button>
                      ) : (
                        <Person name={p.name} sub={p.email} />
                      )}
                    </td>
                    <td className="muted">{roleName(p.role)}</td>
                    <td>{fmtTime(p.firstLogin, tz)}</td>
                    <td>{p.active ? <span className="muted">Active</span> : fmtTime(p.lastLogout, tz)}</td>
                    <td>{fmtMins(p.totalMinutes)}</td>
                  </tr>

                  {expanded && (
                    <tr className="row--detail">
                      <td colSpan={5}>
                        <div className="att-detail">
                          <strong>{p.name} · logged-in sessions</strong>
                          <div className="table-wrap">
                            <table className="user-table">
                              <thead>
                                <tr><th>Login</th><th>Logout</th><th>Time</th></tr>
                              </thead>
                              <tbody>
                                {p.sessions.map((r) => (
                                  <tr key={r.id}>
                                    <td>{fmtTime(r.loginAt, tz)}</td>
                                    <td>
                                      {r.active ? (
                                        <span className="muted">Active</span>
                                      ) : r.timedOut ? (
                                        <span title="Closed without signing out; time is the last activity">
                                          {fmtTime(r.endedAt, tz)} <Pill tone="left">No sign-out</Pill>
                                        </span>
                                      ) : (
                                        fmtTime(r.logoutAt, tz)
                                      )}
                                    </td>
                                    <td>{fmtDuration(r.loginAt, r.endedAt)}</td>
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

/* --------------------------- Monthly attendance --------------------------- */

function MonthlyAttendance({ base }) {
  const [month, setMonthRaw] = useState(currentMonth())
  const [role, setRoleRaw] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedId, setExpandedId] = useState('')

  const setMonth = (v) => { if (v) { setLoading(true); setMonthRaw(v) } }
  const setRole = (v) => { setLoading(true); setRoleRaw(v) }

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      axios
        .get(`${base}/monthly`, { ...api, params: { month, role: role || undefined } })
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
  }, [base, month, role, reloadKey])

  const rows = useMemo(() => data?.rows || [], [data])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q
      ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
      : rows
  }, [rows, query])

  const totals = useMemo(() => ({
    employees: shown.length,
    working: shown.reduce((sum, r) => sum + r.workingDays, 0),
    half: shown.reduce((sum, r) => sum + r.halfDays, 0),
    absent: shown.reduce((sum, r) => sum + r.absentDays, 0),
  }), [shown])

  const monthLabel = new Date(`${month}-15T12:00:00`).toLocaleDateString('en-IN', {
    month: 'long', year: 'numeric',
  })
  const tz = data?.timeZone

  return (
    <>
      <SubHead
        title={`${monthLabel} Attendance`}
        note={`Mon–Sat counted · first login before ${fmtCutoff(data?.halfDayAfter)} = full day, after = half day`}
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="att-toolbar">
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
        <RoleSelect value={role} onChange={setRole} />
        <SearchBox value={query} onChange={setQuery} placeholder="Search employee" />
      </div>

      <Summary
        items={[
          ['Employees', totals.employees, null, 'Active accounts'],
          ['Working days', fmtDays(totals.working), null, 'Full days + half days counted as 0.5'],
          ['Half days', totals.half, totals.half ? 'warn' : null, 'First login at or after the half-day cut-off'],
          ['Absent days', totals.absent, totals.absent ? 'bad' : null, 'Working days with no login'],
        ]}
      />

      <div className="table-wrap">
        <table className="user-table">
          <thead>
            <tr>
              <th>Workforce</th><th>Role</th><th>Avg. Login</th><th>Avg. Logout</th><th>Working Days</th><th>Half Days</th><th>Absent Days</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={7}>Loading monthly attendance…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={7}>No employees found.</EmptyRow>}
            {shown.map((r) => {
              const expanded = expandedId === r.id
              return (
                <Fragment key={r.id}>
                  <tr className={expanded ? 'row--open' : ''}>
                    <td>
                      <button
                        type="button"
                        className="expand-btn"
                        aria-expanded={expanded}
                        onClick={() => setExpandedId(expanded ? '' : r.id)}
                      >
                        {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        <Person name={r.name} sub={r.email} />
                      </button>
                    </td>
                    <td className="muted">{roleName(r.role)}</td>
                    <td>{formatAverageTime(r.login)}</td>
                    <td>{formatAverageTime(r.logout)}</td>
                    <td>{fmtDays(r.workingDays)}</td>
                    <td className={r.halfDays > 0 ? 'att-warn' : 'muted'}>{r.halfDays}</td>
                    <td className={r.absentDays > 0 ? 'att-bad' : 'muted'}>{r.absentDays}</td>
                  </tr>

                  {expanded && (
                    <tr className="row--detail">
                      <td colSpan={7}>
                        <div className="att-detail">
                          <strong>{r.name} · {monthLabel}</strong>
                          <div className="table-wrap">
                            <table className="user-table">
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
