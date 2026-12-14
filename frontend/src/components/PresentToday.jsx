import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { RefreshCw, Search, X } from 'lucide-react'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/adminextra.css'
import { roleLabel } from '../utils/roles'

const api = { withCredentials: true }
const REFRESH_MS = 30000
const errMsg = (err) => err.response?.data?.message || 'Something went wrong. Is the server running?'
const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U'

const clock = (value) =>
  value ? new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }) : '—'

// "5 min ago", "3 h ago", "12 Mar"
function ago(value) {
  if (!value) return 'Never signed in'
  const mins = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000))
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} h ago`
  return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

// Shown as a tab inside Attendance. `base` is the attendance API root (admin or HR).
export default function PresentToday({ base = '/api/admin/attendance' }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all') // all | online | offline

  useEffect(() => {
    let cancelled = false
    const load = () =>
      axios
        .get(`${base}/presence`, api)
        .then(({ data }) => {
          if (cancelled) return
          setData(data)
          setError('')
        })
        .catch((err) => !cancelled && setError(errMsg(err)))
        .finally(() => !cancelled && setLoading(false))
    const first = setTimeout(load, 0)
    const timer = setInterval(load, REFRESH_MS)
    return () => { cancelled = true; clearTimeout(first); clearInterval(timer) }
  }, [base, reloadKey])

  const people = useMemo(() => data?.people || [], [data])
  const q = query.trim().toLowerCase()
  const searched = useMemo(
    () => people.filter((p) => !q || `${p.name} ${p.email} ${p.role} ${p.employeeId || ""} ${p.designation || ""} ${p.department || ""}`.toLowerCase().includes(q)),
    [people, q]
  )
  const online = searched.filter((p) => p.online)
  const offline = searched.filter((p) => !p.online)
  const shown = filter === 'online' ? online : filter === 'offline' ? offline : [...online, ...offline]
  const s = data?.summary

  return (
    <div className="au-page">
      <div className="att-subhead">
        <div>
          <strong>Workforce present today</strong>
          <span>See who is online or offline right now · auto-refresh 30s</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Refresh"
          title="Refresh"
          disabled={loading}
          onClick={() => { setLoading(true); setReloadKey((k) => k + 1) }}
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
        </button>
      </div>

      <dl className="att-summary au-summary">
        <div><dd className="att-summary__good">{s ? s.online : '–'}</dd><dt>Workforce Logged In</dt></div>
        <div><dd>{s ? s.offline : '–'}</dd><dt>Workforce Not Logged In</dt></div>
        <div><dd>{s ? s.total : '–'}</dd><dt>Total</dt></div>
      </dl>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="au-toolbar">
        <div className="au-search">
          <Search size={16} className="au-search-icon" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email or role…"
            aria-label="Search people"
            autoComplete="off"
          />
          {query && (
            <button type="button" className="au-search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>
        <div className="au-filters" style={{ margin: 0 }}>
          {[['all', 'All', searched.length], ['online', 'Online', online.length], ['offline', 'Offline', offline.length]].map(
            ([key, label, n]) => (
              <button key={key} type="button" className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>
                {label} <em>{n}</em>
              </button>
            )
          )}
        </div>
      </div>

      {loading && !data ? (
        <p className="muted">Loading…</p>
      ) : shown.length === 0 ? (
        <div className="au-empty"><p>{q ? `No one matches “${query.trim()}”.` : 'No one in this view.'}</p></div>
      ) : (
        <div className="ol-list">
          {shown.map((p) => (
            <div key={p.id} className="ol-row">
              <div className="au-avatar ol-avatar">
                <span>{initialsOf(p.name)}</span>
                <i className={`ol-dot ${p.online ? 'on' : 'off'}`} />
              </div>
              <div className="ol-main">
                <strong>{p.name}</strong>
                <span>{[p.employeeId, p.designation, p.department].filter(Boolean).join(' · ') || p.email}</span>
              </div>
              <span className="ol-role">{roleLabel(p.role)}</span>
              <div className="ol-status">
                <span className={`ol-pill ${p.online ? 'on' : 'off'}`}>{p.online ? 'Online' : 'Offline'}</span>
                <small>{p.online ? `Since ${clock(p.since)}` : `Last seen ${ago(p.lastSeen)}`}</small>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
