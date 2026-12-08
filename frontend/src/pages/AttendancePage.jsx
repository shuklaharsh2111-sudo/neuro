import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { CalendarCheck, CheckCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import StatCard from '../components/StatCard'
import '../styles/admin.css'

const api = { withCredentials: true }

const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'half-day', label: 'Half day' },
  { value: 'absent', label: 'Absent' },
  { value: 'leave', label: 'On leave' },
]
const WORKED = ['present', 'late', 'half-day']

// Local-calendar helpers (avoid toISOString, which shifts days by timezone).
const pad = (n) => String(n).padStart(2, '0')
const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const todayStr = () => toDateStr(new Date())
const shiftDate = (str, days) => {
  const [y, m, d] = str.split('-').map(Number)
  return toDateStr(new Date(y, m - 1, d + days))
}
const monthOf = (dateStr) => dateStr.slice(0, 7)
const shiftMonth = (monthStr, delta) => {
  const [y, m] = monthStr.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
const prettyDate = (str) => {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}
const prettyMonth = (str) => {
  const [y, m] = str.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

export default function AttendancePage() {
  const [tab, setTab] = useState('daily')

  return (
    <div className="admin-window">
      <header className="admin-header">
        <div>
          <h1>Attendance</h1>
          <p className="content__date">Mark daily attendance and review monthly totals</p>
        </div>
        <div className="tabs" role="tablist">
          {[['daily', 'Daily'], ['monthly', 'Monthly report']].map(([id, label]) => (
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
      </header>

      {tab === 'daily' ? <DailyView /> : <MonthlyView />}
    </div>
  )
}

/* ------------------------------ Daily ------------------------------ */

function DailyView() {
  const [date, setDate] = useState(todayStr())
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [bulkBusy, setBulkBusy] = useState(false)

  const load = useCallback(async (d) => {
    try {
      const { data } = await axios.get('/api/admin/attendance', { ...api, params: { date: d } })
      setData(data)
      setError('')
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load attendance')
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => load(date), 0)
    return () => clearTimeout(t)
  }, [date, load])

  const save = async (row, changes) => {
    const current = row.record || { status: '', checkIn: '', checkOut: '', note: '' }
    const next = { ...current, ...changes }
    if (!next.status) return
    setSavingId(row.user.id)
    setError('')
    try {
      await axios.put('/api/admin/attendance', { userId: row.user.id, date, ...next }, api)
      await load(date) // refresh rows + summary so counts stay accurate
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save attendance')
    } finally {
      setSavingId(null)
    }
  }

  const markAllPresent = async () => {
    setBulkBusy(true)
    setError('')
    try {
      await axios.post('/api/admin/attendance/bulk', { date, status: 'present' }, api)
      await load(date)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark everyone present')
    } finally {
      setBulkBusy(false)
    }
  }

  const s = data?.summary
  const cards = s && [
    { label: 'Present', value: s.present, hint: 'On time', hintTone: 'good' },
    { label: 'Late', value: s.late, hint: 'Arrived late' },
    { label: 'Half day', value: s['half-day'], hint: 'Partial attendance' },
    { label: 'Absent', value: s.absent, hint: s.absent ? 'Not in today' : 'No absences', hintTone: s.absent ? 'bad' : 'good' },
    { label: 'Not marked', value: s.unmarked, hint: s.unmarked ? 'Needs a status' : 'All marked', hintTone: s.unmarked ? 'bad' : 'good' },
  ]

  return (
    <>
      <div className="admin-toolbar">
        <div className="date-nav">
          <button type="button" className="icon-btn" aria-label="Previous day" onClick={() => setDate(shiftDate(date, -1))}>
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            className="date-nav__input"
            value={date}
            max={todayStr()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Attendance date"
          />
          <button
            type="button"
            className="icon-btn"
            aria-label="Next day"
            disabled={date >= todayStr()}
            onClick={() => setDate(shiftDate(date, 1))}
          >
            <ChevronRight size={18} />
          </button>
          {date !== todayStr() && (
            <button type="button" className="btn btn--sm" onClick={() => setDate(todayStr())}>
              Today
            </button>
          )}
        </div>

        <div className="admin-toolbar__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={markAllPresent}
            disabled={bulkBusy || !s || s.unmarked === 0}
            title="Marks only people with no record yet"
          >
            <CheckCheck size={15} /> {bulkBusy ? 'Marking…' : 'Mark unmarked as present'}
          </button>
        </div>
      </div>

      <p className="attendance-date">{prettyDate(date)}</p>

      {error && <p className="form-error" role="alert">{error}</p>}

      {cards && (
        <div className="stats-grid">
          {cards.map((c) => <StatCard key={c.label} {...c} />)}
        </div>
      )}

      <div className="table-wrap" style={{ marginTop: 16 }}>
        <table className="user-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Status</th>
              <th>Check in</th>
              <th>Check out</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {!data && !error && (
              <tr><td colSpan={5} className="table-empty">Loading…</td></tr>
            )}
            {data?.rows.length === 0 && (
              <tr><td colSpan={5} className="table-empty">No active users.</td></tr>
            )}
            {data?.rows.map((row) => {
              const rec = row.record
              const canTime = rec && WORKED.includes(rec.status)
              const busy = savingId === row.user.id
              return (
                <tr key={row.user.id} className={busy ? 'row--saving' : ''}>
                  <td>
                    <p className="user-cell__name">{row.user.name}</p>
                    <p className="user-cell__email">{row.user.email}</p>
                  </td>
                  <td>
                    <select
                      className={`status-select${rec ? ` status-select--${rec.status}` : ''}`}
                      value={rec?.status || ''}
                      disabled={busy}
                      aria-label={`Status for ${row.user.name}`}
                      onChange={(e) => save(row, { status: e.target.value })}
                    >
                      <option value="" disabled>Not marked</option>
                      {STATUSES.map((st) => (
                        <option key={st.value} value={st.value}>{st.label}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="time"
                      className="cell-input"
                      defaultValue={rec?.checkIn || ''}
                      key={`in-${rec?.checkIn}-${rec?.status}`}
                      disabled={!canTime || busy}
                      aria-label={`Check in for ${row.user.name}`}
                      onBlur={(e) => e.target.value !== (rec?.checkIn || '') && save(row, { checkIn: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="time"
                      className="cell-input"
                      defaultValue={rec?.checkOut || ''}
                      key={`out-${rec?.checkOut}-${rec?.status}`}
                      disabled={!canTime || busy}
                      aria-label={`Check out for ${row.user.name}`}
                      onBlur={(e) => e.target.value !== (rec?.checkOut || '') && save(row, { checkOut: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      className="cell-input cell-input--note"
                      defaultValue={rec?.note || ''}
                      key={`note-${rec?.note}-${rec?.status}`}
                      maxLength={300}
                      placeholder={rec ? 'Add a note' : 'Set status first'}
                      disabled={!rec || busy}
                      aria-label={`Note for ${row.user.name}`}
                      onBlur={(e) => e.target.value !== (rec?.note || '') && save(row, { note: e.target.value })}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

/* ----------------------------- Monthly ----------------------------- */

function MonthlyView() {
  const [month, setMonth] = useState(monthOf(todayStr()))
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      setRows(null)
      axios
        .get('/api/admin/attendance/report', { ...api, params: { month } })
        .then(({ data }) => {
          if (cancelled) return
          setRows(data.rows)
          setError('')
        })
        .catch((err) => {
          if (!cancelled) setError(err.response?.data?.message || 'Could not load the report')
        })
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [month])

  const currentMonth = monthOf(todayStr())

  return (
    <>
      <div className="admin-toolbar">
        <div className="date-nav">
          <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeft size={18} />
          </button>
          <span className="date-nav__label">
            <CalendarCheck size={15} /> {prettyMonth(month)}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next month"
            disabled={month >= currentMonth}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table className="user-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Present</th>
              <th>Late</th>
              <th>Half day</th>
              <th>Absent</th>
              <th>Leave</th>
              <th>Attendance</th>
            </tr>
          </thead>
          <tbody>
            {!rows && !error && <tr><td colSpan={7} className="table-empty">Loading…</td></tr>}
            {rows?.length === 0 && <tr><td colSpan={7} className="table-empty">No active users.</td></tr>}
            {rows?.map((r) => (
              <tr key={r.user.id}>
                <td>
                  <p className="user-cell__name">{r.user.name}</p>
                  <p className="user-cell__email">{r.user.email}</p>
                </td>
                <td>{r.present}</td>
                <td>{r.late}</td>
                <td>{r.halfDay}</td>
                <td>{r.absent}</td>
                <td>{r.leave}</td>
                <td>
                  {r.percentage === null ? (
                    <span className="muted">No data</span>
                  ) : (
                    <div className="pct">
                      <div className="pct__bar">
                        <div
                          className={`pct__fill${r.percentage < 75 ? ' pct__fill--low' : ''}`}
                          style={{ width: `${r.percentage}%` }}
                        />
                      </div>
                      <span>{r.percentage}%</span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ marginTop: 10, fontSize: 12 }}>
        Attendance % = (present + late + ½ × half days) ÷ (present + late + half days + absent). Leave days are excluded.
      </p>
    </>
  )
}
