import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import axios from 'axios'
import {
  ArrowRight,
  RefreshCw,
  UserPlus,
  Cake,
  ChevronDown,
  Megaphone
} from 'lucide-react'
import { errMsg } from '../../components/admin/users/userHelpers'
import { Empty, Legend, Donut, Bars, Rows } from '../../components/DashCharts'
import { C } from '../../components/dashChartColors'
import { initialsOf, fmtTime, fmtDate, roleName } from './hrUtils'
import '../../styles/dashboard-glass.css'
import '../../styles/admindash.css'

/* HR dashboard. One-screen layout: KPI strip -> row of three charts ->
   row of compact lists. */

const trendParts = [{ key: 'present', label: 'Present', color: C.orange }]
const roleParts = [{ key: 'count', label: 'Workforce', color: C.orange }]
const todayParts = [
  { key: 'onTime', label: 'On time', color: C.approved },
  { key: 'late', label: 'Late', color: C.pending },
  { key: 'absent', label: 'Absent', color: C.rejected }
]

const Avatar = ({ name, src }) => (
  <div className="ad-avatar">{src ? <img src={src} alt={name} /> : initialsOf(name)}</div>
)

const fmtPosted = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : ''

const fmtBirthday = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })

const birthdayWhen = (person) => {
  if (person.daysUntil === 0) return 'Today'
  if (person.daysUntil === 1) return 'Tomorrow'
  return `In ${person.daysUntil} days`
}

export default function HrDashboard() {
  const { me, openAdd } = useOutletContext() || {}

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [announcements, setAnnouncements] = useState(null)
  const [openAnnId, setOpenAnnId] = useState('')

  useEffect(() => {
    let cancelled = false

    axios
      .get('/api/hr/dashboard', { withCredentials: true })
      .then(({ data: payload }) => {
        if (cancelled) return
        setData(payload)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(errMsg(err, 'Could not load the dashboard. Is the server running?'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/announcements/feed', { withCredentials: true })
      .then(({ data: list }) => !cancelled && setAnnouncements(Array.isArray(list) ? list : []))
      .catch(() => !cancelled && setAnnouncements([]))
    return () => { cancelled = true }
  }, [reloadKey])

  const s = data?.summary
  const val = (n) => (s ? n ?? 0 : '–')
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const trend = (data?.trend || []).map((t) => ({
    label: new Date(`${t.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' }),
    present: t.present
  }))
  const trendTotal = trend.reduce((a, t) => a + t.present, 0)

  const roleRows = Object.entries(data?.roleCounts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([role, count]) => ({ label: roleName(role), count }))

  const total = s?.totalEmployees || 0
  const late = s?.lateToday || 0
  const onTime = Math.max(0, (s?.presentToday || 0) - late)
  const absent = s?.absentToday || 0
  const donutValues = { onTime, late, absent }

  const present = data?.presentToday || []
  const notIn = data?.absentToday || []
  const joiners = data?.newJoiners || []
  const birthdays = data?.birthdays || []
  const toggleAnnouncement = (a) => {
    setOpenAnnId((cur) => (cur === a.id ? '' : a.id))
    if (!a.isRead) {
      setAnnouncements((list) => list.map((x) => (x.id === a.id ? { ...x, isRead: true } : x)))
      axios.post(`/api/announcements/${a.id}/read`, {}, { withCredentials: true }).catch(() => {})
    }
  }

  const unreadCount = (announcements || []).filter((a) => !a.isRead).length

  const refresh = () => {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <div className="dashboard-content dash-glass admin-dash">
      <div className="ad-topbar">
        <div className="ad-greet">
          <strong>{greeting}, {me?.name?.split(' ')[0] || 'HR'}</strong>
          <span>Headcount and today's attendance across the team</span>
        </div>

        <div className="ad-actions">
          {openAdd && (
            <button type="button" className="ad-link ad-btn" onClick={openAdd}>
              <UserPlus size={13} /> Onboard Workforce
            </button>
          )}

          <button
            type="button"
            className="ad-link"
            onClick={refresh}
            disabled={loading}
            title="Refresh"
          >
            <RefreshCw size={13} className={loading ? 'spin' : ''} />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {/* KPI strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Workforce</span>
          <strong className="kpi-value">{val(s?.totalEmployees)}</strong>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Today's Workforce</span>
          <strong className="kpi-value">{val(s?.presentToday)}</strong>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Workforce absent</span>
          <strong className="kpi-value">{val(s?.absentToday)}</strong>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Workforce Logged In</span>
          <strong className="kpi-value">{val(s?.onlineNow)}</strong>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Late today</span>
          <strong className="kpi-value">{val(s?.lateToday)}</strong>
        </div>
      </div>

      {/* graphs + bar data */}
      <div className="ad-analytics">
        <div className="ad-grid">
          <div className="glass-panel sc-card">
            <h3>Attendance — last 7 days</h3>
            <p className="sc-sub">Workforce who logged in each day</p>

            {!data || trendTotal === 0 ? (
              <Empty text={loading ? 'Loading…' : 'No data yet'} />
            ) : (
              <Bars groups={trend} parts={trendParts} />
            )}
          </div>

          <div className="glass-panel sc-card">
            <h3>Today's attendance</h3>
            <p className="sc-sub">On time, late and absent</p>

            {!data || total === 0 ? (
              <Empty text={loading ? 'Loading…' : 'No Workforce yet'} />
            ) : (
              <div className="sc-donut-row">
                <Donut
                  slices={todayParts.map((p) => ({
                    label: p.label,
                    color: p.color,
                    value: donutValues[p.key]
                  }))}
                  center={`${s?.attendanceRate ?? 0}%`}
                  sub="attendance"
                />

                <Legend
                  items={todayParts.map((p) => ({
                    label: p.label,
                    color: p.color,
                    value: donutValues[p.key]
                  }))}
                />
              </div>
            )}
          </div>

          <div className="glass-panel sc-card">
            <h3>Headcount by role</h3>
            <p className="sc-sub">{total} total · top {roleRows.length || 0} roles</p>

            {roleRows.length === 0 ? (
              <Empty text={loading ? 'Loading…' : 'No workforce yet'} />
            ) : (
              <Rows rows={roleRows} parts={roleParts} />
            )}
          </div>
        </div>
      </div>

      {/* in today / not in yet, side by side */}
      <div className="ad-bottom two">
        <div className="glass-panel ad-panel">
          <div className="ad-attn-head">
            <h2>In today</h2>
            <span className={`ad-count ${present.length ? '' : 'zero'}`}>
              {data ? present.length : '–'}
            </span>
            <Link to="/hr/employees" className="ad-link">View all <ArrowRight size={13} /></Link>
          </div>

          {!data ? (
            <p className="ad-empty">Loading…</p>
          ) : present.length === 0 ? (
            <p className="ad-empty">Nobody has logged in yet today.</p>
          ) : (
            <div className="ad-rows">
              {present.slice(0, 4).map((p) => (
                <div className="ad-row" key={p.id}>
                  <Avatar name={p.name} src={p.profileImage} />

                  <div className="ad-row-main">
                    <span className="ad-row-title">{p.name}</span>
                    <span className="ad-row-co">{roleName(p.role)}</span>
                  </div>

                  <div className="ad-row-meta">
                    <span className={`hr-pill ${p.late ? 'late' : p.online ? 'online' : 'left'}`}>
                      {p.late ? 'Late' : p.online ? 'Online' : 'Left'}
                    </span>
                    <span>{fmtTime(p.firstLogin)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel ad-panel">
          <div className="ad-attn-head">
            <h2>Not in yet</h2>
            <span className={`ad-count ${notIn.length ? '' : 'zero'}`}>
              {data ? notIn.length : '–'}
            </span>
            <Link to="/hr/employees" className="ad-link">View all <ArrowRight size={13} /></Link>
          </div>

          {!data ? (
            <p className="ad-empty">Loading…</p>
          ) : notIn.length === 0 ? (
            <p className="ad-empty">Everyone has logged in today.</p>
          ) : (
            <div className="ad-rows">
              {notIn.slice(0, 4).map((p) => (
                <div className="ad-row" key={p.id}>
                  <Avatar name={p.name} src={p.profileImage} />

                  <div className="ad-row-main">
                    <span className="ad-row-title">{p.name}</span>
                    <span className="ad-row-co">{roleName(p.role)}</span>
                  </div>

                  <div className="ad-row-meta"><span className="hr-pill absent">Absent</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* announcements: what has been shared with the team */}
      <div className="ad-bottom">
        <div className="glass-panel ad-panel">
          <div className="ad-attn-head">
            <h2><Megaphone size={14} /> Announcements</h2>
            <span className={`ad-count ${unreadCount ? '' : 'zero'}`}>
              {announcements ? unreadCount : '–'}
            </span>
            <span className="ad-head-note">Unread</span>
          </div>

          {!announcements ? (
            <p className="ad-empty">Loading…</p>
          ) : announcements.length === 0 ? (
            <p className="ad-empty">No announcements right now.</p>
          ) : (
            <div className="ad-rows">
              {announcements.slice(0, 6).map((a) => (
                <div key={a.id}>
                  <div
                    className="ad-row"
                    role="button"
                    tabIndex={0}
                    aria-expanded={openAnnId === a.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => toggleAnnouncement(a)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggleAnnouncement(a)
                      }
                    }}
                  >
                    <div className="ad-avatar"><Megaphone size={15} /></div>

                    <div className="ad-row-main">
                      <span className="ad-row-title">{a.title}</span>
                      <span className="ad-row-co">
                        {a.creatorName ? `${a.creatorName} · ` : ''}{fmtPosted(a.publishAt)}
                      </span>
                    </div>

                    <div className="ad-row-meta">
                      {a.priority && a.priority !== 'normal' && (
                        <span className={`hr-pill ${a.priority === 'urgent' ? 'absent' : 'doc-pending'}`}>{a.priority}</span>
                      )}
                      {!a.isRead && <span className="hr-pill doc-progress">New</span>}
                      <ChevronDown
                        size={15}
                        style={{ transition: 'transform .2s', transform: openAnnId === a.id ? 'rotate(180deg)' : 'none' }}
                      />
                    </div>
                  </div>

                  {openAnnId === a.id && (
                    <div className="ad-ann-body" style={{ padding: '4px 14px 14px 58px', fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap', color: 'var(--text-2, #475569)' }}>
                      {a.description || 'No details provided.'}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* birthdays (above) and new joiners (bottom) */}
      <div className="ad-bottom">
        <div className="glass-panel ad-panel">
          <div className="ad-attn-head">
            <h2><Cake size={14} /> Upcoming birthdays</h2>
            <span className={`ad-count ${birthdays.length ? '' : 'zero'}`}>
              {data ? birthdays.length : '–'}
            </span>
            <span className="ad-head-note">Next 30 days</span>
            <Link to="/hr/employees" className="ad-link">View all <ArrowRight size={13} /></Link>
          </div>

          {!data ? (
            <p className="ad-empty">Loading…</p>
          ) : birthdays.length === 0 ? (
            <p className="ad-empty">No birthdays in the next 30 days.</p>
          ) : (
            <div className="ad-rows">
              {birthdays.map((p) => (
                <div className="ad-row" key={p.id}>
                  <Avatar name={p.name} src={p.profileImage} />

                  <div className="ad-row-main">
                    <span className="ad-row-title">{p.name}</span>
                    <span className="ad-row-co">
                      {roleName(p.role)}{p.age ? ` · turns ${p.age}` : ''}
                    </span>
                  </div>

                  <div className="ad-row-meta">
                    <span className={`hr-pill ${p.daysUntil === 0 ? 'today' : 'soon'}`}>
                      {birthdayWhen(p)}
                    </span>
                    <span>{fmtBirthday(p.birthday)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel ad-panel">
          <div className="ad-attn-head">
            <h2>New Workforce</h2>
            <span className={`ad-count ${joiners.length ? '' : 'zero'}`}>
              {data ? joiners.length : '–'}
            </span>
            <Link to="/hr/employees" className="ad-link">View all <ArrowRight size={13} /></Link>
          </div>

          {!data ? (
            <p className="ad-empty">Loading…</p>
          ) : joiners.length === 0 ? (
            <p className="ad-empty">No one has joined in the last 30 days.</p>
          ) : (
            <div className="ad-rows">
              {joiners.slice(0, 6).map((p) => (
                <div className="ad-row" key={p.id}>
                  <Avatar name={p.name} src={p.profileImage} />

                  <div className="ad-row-main">
                    <span className="ad-row-title">{p.name}</span>
                    <span className="ad-row-co">{roleName(p.role)}</span>
                  </div>

                  <div className="ad-row-meta"><span>{fmtDate(p.joinedAt)}</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
