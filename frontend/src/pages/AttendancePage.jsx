import { Fragment, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  RefreshCw,
  Search,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import '../styles/admin.css'

const api = { withCredentials: true }
const REFRESH_MS = 30000
const ROLES = ['user', 'admin']

/* ------------------------------ helpers ------------------------------ */

const roleName = (r) => (r ? r.charAt(0).toUpperCase() + r.slice(1) : '—')
const errMsg = (err) => err.response?.data?.message || 'Something went wrong. Is the server running?'

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || '?'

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

const longDay = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  })

/* --------------------------- shared pieces --------------------------- */

const Pill = ({ tone, children, className = '' }) => (
  <span className={`badge badge--${tone} ${className}`}>{children}</span>
)

const Person = ({ name, sub }) => (
  <div className="user-cell">
    <div className="user-cell__avatar">{initialsOf(name)}</div>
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
    <button type="button" className="btn btn--primary" onClick={onRefresh} disabled={busy}>
      <RefreshCw size={15} className={busy ? 'spin' : ''} /> Refresh
    </button>
  </div>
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
  ['current', 'Current day', CalendarClock],
  ['history', 'History', History],
  ['monthly', 'Monthly Attendance', CalendarDays],
]

export default function AttendancePage() {
  const [tab, setTab] = useState('current')

  return (
    <div className="admin-window">
      <header className="admin-header">
        <div>
          <h1>Attendance</h1>
          <p className="content__date">Track daily, historical and monthly employee attendance.</p>
        </div>
      </header>

      <div className="tabs att-tabs" role="tablist" aria-label="Attendance view">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tabs__tab${tab === id ? ' tabs__tab--active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'current' && <CurrentDay />}
      {tab === 'history' && <DayHistory />}
      {tab === 'monthly' && <MonthlyAttendance />}
    </div>
  )
}

/* ---------------------------- Current day ---------------------------- */

function CurrentDay() {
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
        .get('/api/admin/attendance/today', api)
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
  }, [reloadKey])

  const rows = useMemo(() => data?.people || [], [data])

  const counts = useMemo(() => ({
    present: rows.filter((r) => r.state !== 'absent').length,
    online: rows.filter((r) => r.state === 'online').length,
    left: rows.filter((r) => r.state === 'left').length,
    late: rows.filter((r) => r.late).length,
    absent: rows.filter((r) => r.state === 'absent').length,
  }), [rows])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q) && !r.email.toLowerCase().includes(q)) return false
      if (role && r.role !== role) return false
      if (status === 'late') return r.late
      if (status !== 'all' && r.state !== status) return false
      return true
    })
  }, [rows, query, role, status])

  const chips = [
    ['all', 'All', rows.length],
    ['online', 'Online', counts.online],
    ['left', 'Signed out', counts.left],
    ['late', 'Late', counts.late],
    ['absent', 'Not in yet', counts.absent],
  ]

  const tz = data?.timeZone
  const dash = (n) => (data ? n : '–')

  return (
    <>
      <SubHead
        title={longDay(data?.date || daysAgo(0))}
        note={data ? `Updated ${fmtTime(data.updatedAt, tz)} · refreshes every 30 seconds` : 'Loading…'}
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="stats-grid">
        <StatCard label="Present today" value={dash(counts.present)} hint="Logged in at least once" hintTone="good" />
        <StatCard label="Online now" value={dash(counts.online)} hint="Active in the last 5 min" />
        <StatCard
          label={`Late (after ${data?.lateAfter || '10:30'})`}
          value={dash(counts.late)}
          hint="First login after cut-off"
        />
        <StatCard
          label="Not in yet"
          value={dash(counts.absent)}
          hint={counts.absent ? 'No login today' : 'Everyone is in'}
          hintTone={counts.absent ? 'bad' : 'good'}
        />
      </div>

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
              <th>Employee</th><th>Role</th><th>Status</th><th>First login</th><th>Last logout</th><th>Time today</th>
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
                <td><Pill tone={r.role}>{roleName(r.role)}</Pill></td>
                <td>
                  <div className="pill-row">
                    {r.state === 'online' && <Pill tone="online">Online</Pill>}
                    {r.state === 'left' && <Pill tone="left">Signed out</Pill>}
                    {r.state === 'absent' && <Pill tone="absent">Not in yet</Pill>}
                    {r.late && <Pill tone="late">Late</Pill>}
                  </div>
                </td>
                <td>{fmtTime(r.first, tz)}</td>
                <td>{r.state === 'online' ? <Pill tone="online">Active</Pill> : fmtTime(r.lastOut, tz)}</td>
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

function DayHistory() {
  const [date, setDateRaw] = useState(daysAgo(1))
  const [role, setRoleRaw] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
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
        .get('/api/admin/attendance/history', { ...api, params: { date, role: role || undefined } })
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
  }, [date, role, reloadKey])

  const records = useMemo(() => data?.records || [], [data])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q
      ? records.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
      : records
  }, [records, query])

  const stats = useMemo(() => ({
    sessions: shown.length,
    people: new Set(shown.map((r) => String(r.userId))).size,
    open: shown.filter((r) => !r.logoutAt).length,
  }), [shown])

  const tz = data?.timeZone

  return (
    <>
      <SubHead
        title={longDay(date)}
        note="Pick a day to see every login and logout on that day."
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

      <div className="stats-grid">
        <StatCard label="Sessions" value={stats.sessions} hint="Logins on this day" />
        <StatCard label="People" value={stats.people} hint="Different employees" hintTone="good" />
        <StatCard label="No logout yet" value={stats.open} hint="Never signed out" />
      </div>

      <div className="table-wrap">
        <table className="user-table">
          <thead>
            <tr><th>Employee</th><th>Role</th><th>Login</th><th>Logout</th><th>Duration</th></tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={5}>Loading…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={5}>No sessions on this day.</EmptyRow>}
            {shown.map((r) => (
              <tr key={r.id}>
                <td><Person name={r.name} sub={r.email} /></td>
                <td><Pill tone={r.role}>{roleName(r.role)}</Pill></td>
                <td>{fmtTime(r.loginAt, tz)}</td>
                <td>
                  {r.active ? (
                    <Pill tone="online">Active</Pill>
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
    </>
  )
}

/* --------------------------- Monthly attendance --------------------------- */

function MonthlyAttendance() {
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
        .get('/api/admin/attendance/monthly', { ...api, params: { month, role: role || undefined } })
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
  }, [month, role, reloadKey])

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
        note="Sunday is excluded · Monday to Saturday are counted · a day with any login is a working day"
        busy={loading}
        onRefresh={() => { setLoading(true); setReloadKey((k) => k + 1) }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="att-toolbar">
        <div className="date-nav date-nav--flush">
          <CalendarDays size={16} className="date-nav__icon" />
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

      <div className="stats-grid">
        <StatCard label="Employees" value={totals.employees} hint="Active accounts" />
        <StatCard label="Total working days" value={totals.working} hint="Days with a login" hintTone="good" />
        <StatCard
          label="Total absent days"
          value={totals.absent}
          hint={totals.absent ? 'Working days with no login' : 'No absences'}
          hintTone={totals.absent ? 'bad' : 'good'}
        />
      </div>

      <div className="table-wrap">
        <table className="user-table">
          <thead>
            <tr>
              <th>Employee</th><th>Role</th><th>Avg. Login</th><th>Avg. Logout</th><th>Working Days</th><th>Absent Days</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <EmptyRow cols={6}>Loading monthly attendance…</EmptyRow>}
            {data && shown.length === 0 && <EmptyRow cols={6}>No employees found.</EmptyRow>}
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
                    <td><Pill tone={r.role}>{roleName(r.role)}</Pill></td>
                    <td>{formatAverageTime(r.login)}</td>
                    <td>{formatAverageTime(r.logout)}</td>
                    <td><Pill tone="online">{r.workingDays}</Pill></td>
                    <td><Pill tone={r.absentDays > 0 ? 'absent' : 'online'}>{r.absentDays}</Pill></td>
                  </tr>

                  {expanded && (
                    <tr className="row--detail">
                      <td colSpan={6}>
                        <div className="att-detail">
                          <strong>Daily attendance — {monthLabel}</strong>
                          <div className="table-wrap">
                            <table className="user-table">
                              <thead>
                                <tr><th>Date</th><th>Status</th><th>First Login</th><th>Last Logout</th></tr>
                              </thead>
                              <tbody>
                                {r.daily.length === 0 && <EmptyRow cols={4}>No working days in this period.</EmptyRow>}
                                {r.daily.map((d) => (
                                  <tr key={d.date}>
                                    <td>{formatDay(d.date)}</td>
                                    <td>
                                      <Pill tone={d.status === 'present' ? 'online' : 'absent'}>
                                        {d.status === 'present' ? 'Present' : 'Absent'}
                                      </Pill>
                                    </td>
                                    <td>{fmtTime(d.firstLogin, tz)}</td>
                                    <td>{fmtTime(d.lastLogout, tz)}</td>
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
