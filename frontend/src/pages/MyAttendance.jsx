import { useEffect, useState } from 'react'
import axios from 'axios'
import { createPortal } from 'react-dom'
import { Plus, RefreshCw, X } from 'lucide-react'
import HolidayCalendar from '../components/HolidayCalendar'
import LeaveDetailsModal from '../components/LeaveDetailsModal'
import MyMonthlyChart from '../components/MyMonthlyChart'
import { leaveTypeLabel } from '../utils/leaveTypes'
import '../styles/myAttendance.css'

const api = { withCredentials: true }
const pad = (n) => String(n).padStart(2, '0')
const todayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const currentMonth = () => todayKey().slice(0, 7)
const formatDate = (v) => new Date(`${v}T12:00:00`).toLocaleDateString('en-IN', {
  weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
})
const formatTime = (v) => v
  ? new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  : '—'

const statusClass = (status) => {
  if (status === 'Present') return 'present'
  if (status === 'Late') return 'late'
  if (status === 'Half Day' || status === 'Half Day Leave') return 'half'
  if (status === 'On Leave') return 'leave'
  return 'absent'
}

export default function MyAttendance() {
  const [tab, setTab] = useState('current')
  const [current, setCurrent] = useState(null)
  const [monthly, setMonthly] = useState(null)
  const [month, setMonth] = useState(currentMonth())
  const [leaves, setLeaves] = useState([])
  const [showLeave, setShowLeave] = useState(false)
  const [openLeave, setOpenLeave] = useState(null)
  const [form, setForm] = useState({ leaveType: 'paid_sick', dayType: 'full', fromDate: todayKey(), toDate: todayKey(), reason: '' })
  const [balance, setBalance] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reload, setReload] = useState(0)

  const loadCurrent = async () => {
    const { data } = await axios.get('/api/my-attendance/current', api)
    setCurrent(data)
  }

  const loadMonth = async () => {
    const { data } = await axios.get('/api/my-attendance/monthly', { ...api, params: { month } })
    setMonthly(data)
  }

  const loadLeaves = async () => {
    const { data } = await axios.get('/api/my-attendance/leaves', api)
    setLeaves(data.leaves || [])
  }
  const loadBalance = async () => {
    const { data } = await axios.get('/api/my-attendance/leave-balance', api)
    setBalance(data.balance)
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const requests = [
          axios.get('/api/my-attendance/current', api),
          axios.get('/api/my-attendance/monthly', { ...api, params: { month } }),
          axios.get('/api/my-attendance/leaves', api),
          axios.get('/api/my-attendance/leave-balance', api),
        ]
        const [c, m, l, b] = await Promise.all(requests)
        if (cancelled) return
        setCurrent(c.data)
        setMonthly(m.data)
        setLeaves(l.data.leaves || [])
        setBalance(b.data.balance)
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || 'Unable to load attendance')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [month, reload])

  const submitLeave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await axios.post('/api/my-attendance/leaves', form, api)
      setMessage('Leave request submitted successfully.')
      setShowLeave(false)
      setForm({ leaveType: 'paid_sick', dayType: 'full', fromDate: todayKey(), toDate: todayKey(), reason: '' })
      await Promise.all([loadLeaves(), loadBalance()])
      setReload((v) => v + 1)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to submit leave request')
    } finally {
      setSaving(false)
    }
  }

  const setField = (key, value) => setForm((old) => {
    const next = { ...old, [key]: value }
    if (next.dayType === 'half' || next.toDate < next.fromDate) next.toDate = next.fromDate
    return next
  })

  return (
    <div className="my-att-page">
      <header className="my-att-header">
        <div>
          <span className="my-att-eyebrow">EMPLOYEE SELF SERVICE</span>
          <h1>My HR</h1>
          <p>Track your daily presence, working hours and leave requests.</p>
        </div>
        <div className="my-att-header-actions">
          <HolidayCalendar buttonClass="my-att-btn my-att-btn--icon" />
          <button type="button" className="my-att-btn my-att-btn--icon" onClick={() => setReload((v) => v + 1)} title="Refresh">
            <RefreshCw size={16} />
          </button>
          <button
            type="button"
            className="my-att-btn my-att-btn--primary my-att-apply-leave"
            onClick={() => setShowLeave(true)}
            aria-expanded={showLeave}
            aria-controls="my-att-leave-form"
          >
            <Plus size={16} /> Apply Leave
          </button>
        </div>
      </header>

      <div className="my-att-topbar">
        <div className="my-att-tabs">
          <button className={tab === 'current' ? 'active' : ''} onClick={() => setTab('current')}>Current</button>
          <button className={tab === 'monthly' ? 'active' : ''} onClick={() => setTab('monthly')}>Monthly</button>
        </div>
        {tab === 'monthly' && (
          <input type="month" value={month} max={currentMonth()} onChange={(e) => setMonth(e.target.value)} />
        )}
      </div>

      {error && <div className="my-att-alert my-att-alert--error">{error}</div>}
      {message && <div className="my-att-alert my-att-alert--success">{message}</div>}
      {showLeave && createPortal(
        <div className="my-att-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowLeave(false) }}>
        <form id="my-att-leave-form" className="my-att-leave-form" onSubmit={submitLeave} role="dialog" aria-modal="true" aria-label="Apply for leave">
          <div className="my-att-form-heading">
            <h3>Apply for Leave</h3>
            <span>{balance?.isFirstYear ? 'First Year' : balance?.isRegular ? 'Regular' : 'Leave Balance'}</span>
            <button type="button" className="my-att-form-close" onClick={() => setShowLeave(false)} aria-label="Close"><X size={18} /></button>
          </div>

          {balance && (
            <div className="my-att-form-bank">
              <div className="my-att-form-bank-title">My Leave Bank</div>

              <div className="my-att-bank-grid">
                <div className="my-att-bank-card sick">
                  <span>Paid Sick Leaves</span>
                  <strong>{balance.paidSickRemaining}</strong>
                  <small>Available out of {balance.paidSickEntitlement} · Used {balance.paidSickUsed}</small>
                </div>

                {balance.privilegedEntitlement > 0 ? (
                  <div className="my-att-bank-card privileged">
                    <span>Privileged Leaves</span>
                    <strong>{balance.privilegedRemaining}</strong>
                    <small>Available out of {balance.privilegedEntitlement} · Used {balance.privilegedUsed}</small>
                  </div>
                ) : (
                  <div className="my-att-bank-card privileged locked">
                    <span>Privileged Leaves</span>
                    <strong>Locked</strong>
                    <small>{balance.privilegedStartsOn ? `Starts ${formatDate(balance.privilegedStartsOn)}` : 'Not available'}</small>
                  </div>
                )}
              </div>

              {balance.upcoming && (
                <div className="my-att-bank-upcoming">
                  <strong>After Probation</strong>
                  <span>
                    From {formatDate(balance.upcoming.startsOn)} you get {balance.upcoming.paidSick} Paid Sick + {balance.upcoming.privileged} Privileged Leaves every policy year.
                  </span>
                </div>
              )}

              {balance.isFirstYear && (
                <p className="my-att-bank-note">
                  In your first year you get {balance.paidSickEntitlement} Paid Sick Leaves — one leave per month, one full working day at a time.
                </p>
              )}

              {balance.policyStart && (
                <p className="my-att-bank-period">
                  Policy period: {formatDate(balance.policyStart)} to {formatDate(balance.policyEnd)}
                </p>
              )}
            </div>
          )}
          <label>Leave Type
            <select value={form.leaveType} onChange={(e) => setField('leaveType', e.target.value)}>
              <option value="paid_sick">Sick Leave</option>
              <option value="privileged" disabled={!(balance?.privilegedEntitlement > 0)}>
                Privileged Leave{balance && !(balance.privilegedEntitlement > 0) ? ' (starts after probation)' : ''}
              </option>
            </select>
          </label>
          <label>Day Type
            <select value={form.dayType} onChange={(e) => setField('dayType', e.target.value)}>
              <option value="full">Full Day</option>
              <option value="half">Half Day</option>
            </select>
          </label>
          <label>From Date
            <input type="date" value={form.fromDate} onChange={(e) => setField('fromDate', e.target.value)} required />
          </label>
          <label>To Date
            <input type="date" value={form.toDate} min={form.fromDate} disabled={form.dayType === 'half'} onChange={(e) => setField('toDate', e.target.value)} required />
          </label>
          <label className="my-att-leave-reason">Reason
            <textarea value={form.reason} maxLength={500} onChange={(e) => setField('reason', e.target.value)} placeholder="Enter reason for leave" />
          </label>
          <div className="my-att-form-actions">
            <button type="button" className="my-att-btn" onClick={() => setShowLeave(false)}>Cancel</button>
            <button type="submit" className="my-att-btn my-att-btn--primary" disabled={saving}>{saving ? 'Submitting…' : 'Submit Request'}</button>
          </div>
        </form>
        </div>,
        document.body
      )}

      {loading ? <div className="my-att-empty">Loading attendance…</div> : tab === 'current' ? (
        <CurrentView data={current} />
      ) : (
        <MonthlyView data={monthly} />
      )}

      <section className="my-att-leaves">
        <div className="my-att-section-head">
          <div><h2>My Leave Requests</h2><p>Leave applications and their current status</p></div>
        </div>
        {leaves.length === 0 ? <div className="my-att-empty">No leave requests submitted yet.</div> : (
          <div className="my-att-leave-list">
            {leaves.map((l) => (
              <div
                className="my-att-leave-row lv-clickable"
                key={l._id}
                role="button"
                tabIndex={0}
                title="Click to see the leave details"
                onClick={() => setOpenLeave(l)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault()
                    setOpenLeave(l)
                  }
                }}
              >
                <div>
                  <strong>
                    {leaveTypeLabel(l.leaveType)}
                    {' · '}
                    {l.dayType === 'half' ? 'Half Day' : 'Full Day'}
                  </strong>
                  <span>{l.fromDate}{l.toDate !== l.fromDate ? ` – ${l.toDate}` : ''}</span>
                  <small>{l.reason || 'No reason provided'}</small>
                </div>
                <span className={`my-att-status ${statusClass(l.status === 'approved' ? 'Present' : l.status === 'rejected' ? 'Absent' : 'Late')}`}>
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <MyDocuments reload={reload} />

      {openLeave && <LeaveDetailsModal leave={openLeave} onClose={() => setOpenLeave(null)} />}
    </div>
  )
}

// Every document uploaded on this person's account.
function MyDocuments({ reload }) {
  const [docs, setDocs] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    axios.get('/api/my-attendance/documents', api)
      .then(({ data }) => { if (!cancelled) { setDocs(data.documents); setError('') } })
      .catch(() => { if (!cancelled) setError('Could not load your documents. Use refresh to try again.') })
    return () => { cancelled = true }
  }, [reload])

  return (
    <section className="my-att-leaves">
      <div className="my-att-section-head">
        <div><h2>My Documents</h2><p>Documents uploaded on your account</p></div>
      </div>
      {error ? <div className="my-att-empty">{error}</div>
        : !docs ? <div className="my-att-empty">Loading documents…</div>
        : !docs.length ? <div className="my-att-empty">No documents uploaded yet.</div>
        : (
          <div className="my-att-leave-list">
            {docs.map((d) => (
              <div className="my-att-leave-row" key={d.url}>
                <div>
                  <strong>{d.category}</strong>
                  <span>{d.name}</span>
                  {d.uploadedAt && <small>Uploaded {new Date(d.uploadedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</small>}
                </div>
                <a className="my-att-btn" href={d.url} target="_blank" rel="noreferrer">View</a>
              </div>
            ))}
          </div>
        )}
    </section>
  )
}

function CurrentView({ data }) {
  if (!data) return <div className="my-att-empty">No attendance data available.</div>
  return (
    <>


      <section className="my-att-card">
        <div className="my-att-section-head">
          <div><h2>Today’s Attendance</h2><p>Your login and logout activity for today</p></div>
        </div>
        <AttendanceTable days={[data]} />
      </section>
    </>
  )
}

function MonthlyView({ data }) {
  return (
    <section className="my-att-card">
      <div className="my-att-section-head">
        <div><h2>Monthly Attendance</h2><p>Daily attendance records and working hours</p></div>
        <span>{data?.month || ''}</span>
      </div>
      <MyMonthlyChart month={data?.month} days={data?.days || []} />
      <AttendanceTable days={data?.days || []} />
    </section>
  )
}

function AttendanceTable({ days }) {
  return (
    <div className="my-att-table-wrap">
      <table className="my-att-table">
        <thead><tr><th>First Login</th><th>Last Logout</th><th>Working Hours</th><th>Status</th></tr></thead>
        <tbody>
          {days.length === 0 ? <tr><td colSpan="6" className="my-att-empty">No attendance records found.</td></tr> : days.map((d) => (
            <tr key={d.date}>
              <td>{d.loginTime}</td>
              <td>{d.logoutTime}</td>
              <td>{d.workingHours}</td>
              <td><span className={`my-att-status ${statusClass(d.status)}`}>{d.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}