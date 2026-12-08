import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import axios from 'axios'
import {
  Ban,
  CalendarDays,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import UserModal from '../components/UserModal'
import '../styles/admin.css'
import '../styles/adminusers.css'

const api = { withCredentials: true }
const ROLES = ['admin', 'user']
const roleLabel = (r) => (r ? r.charAt(0).toUpperCase() + r.slice(1) : '—')
const emptyForm = { name: '', email: '', password: '', role: 'user', manager: '' }
const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U'
const fmtJoined = (d) => {
  const date = d ? new Date(d) : null
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'
}
const errMsg = (err, fallback = 'Something went wrong. Is the server running?') =>
  err.response?.data?.message || fallback

export default function AdminPanel() {
  const navigate = useNavigate()
  const { me } = useOutletContext()

  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [created, setCreated] = useState('')

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL') // ALL | admin | user | INACTIVE

  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)

  const [editUser, setEditUser] = useState(null)

  const [pwTarget, setPwTarget] = useState(null)
  const [pw, setPw] = useState({ next: '', confirm: '' })
  const [pwShow, setPwShow] = useState(false)
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState('')

  const [delTarget, setDelTarget] = useState(null)
  const [delBusy, setDelBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [usersRes, statsRes] = await Promise.all([
        axios.get('/api/admin/users', api),
        axios.get('/api/admin/stats', api),
      ])
      setUsers(usersRes.data)
      setStats(statsRes.data)
    } catch (err) {
      const status = err.response?.status
      if (status === 401) navigate('/login', { replace: true, state: { from: '/admin' } })
      else if (status === 403) navigate('/', { replace: true })
      else setError('Could not load admin data. Is the server running?')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    const t = setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  const refreshStats = () =>
    axios.get('/api/admin/stats', api).then((r) => setStats(r.data)).catch(() => {})

  const clearNotes = () => { setError(''); setCreated('') }

  /* ------------------------------ add user ------------------------------ */
  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))
  const closeForm = () => { setAdding(false); setForm(emptyForm); setShowPassword(false) }

  const addUser = async (e) => {
    e.preventDefault()
    setBusy(true)
    clearNotes()
    try {
      const { data } = await axios.post(
        '/api/admin/users',
        {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          manager: form.manager || null,
        },
        api
      )
      setUsers((list) => [data, ...list])
      setCreated(`${data.name} was added. They can log in with ${data.email}.`)
      closeForm()
      refreshStats()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  /* ----------------------------- edit / save ----------------------------- */
  const onSaved = (saved, wasEdit) => {
    setUsers((list) => (wasEdit ? list.map((u) => (u.id === saved.id ? saved : u)) : [saved, ...list]))
    setEditUser(null)
    refreshStats()
  }

  /* ---------------------------- activate / ban ---------------------------- */
  const toggleActive = async (u) => {
    clearNotes()
    try {
      const { data } = await axios.patch(`/api/admin/users/${u.id}`, { isActive: !u.isActive }, api)
      setUsers((list) => list.map((x) => (x.id === data.id ? data : x)))
      setCreated(data.isActive ? `${data.name} was reactivated.` : `${data.name} was deactivated.`)
      refreshStats()
    } catch (err) {
      setError(errMsg(err, 'Could not update user'))
    }
  }

  /* ----------------------------- password ----------------------------- */
  const openPw = (u) => { setPwTarget(u); setPw({ next: '', confirm: '' }); setPwShow(false); setPwError(''); clearNotes() }
  const closePw = () => { setPwTarget(null); setPw({ next: '', confirm: '' }); setPwShow(false); setPwError('') }
  const confirmPw = async (e) => {
    e.preventDefault()
    if (pw.next.length < 6) return setPwError('Password must be at least 6 characters.')
    if (pw.next !== pw.confirm) return setPwError('The two passwords do not match.')
    setPwBusy(true)
    setPwError('')
    try {
      await axios.patch(`/api/admin/users/${pwTarget.id}`, { password: pw.next }, api)
      setCreated(`Password changed for ${pwTarget.name}.`)
      closePw()
    } catch (err) {
      setPwError(errMsg(err, 'Could not change password'))
    } finally {
      setPwBusy(false)
    }
  }

  /* ------------------------------- delete ------------------------------- */
  const confirmDelete = async () => {
    const u = delTarget
    setDelBusy(true)
    clearNotes()
    try {
      await axios.delete(`/api/admin/users/${u.id}`, api)
      setUsers((list) =>
        list.filter((x) => x.id !== u.id).map((x) => (x.manager?.id === u.id ? { ...x, manager: null } : x))
      )
      setDelTarget(null)
      refreshStats()
    } catch (err) {
      setDelTarget(null)
      setError(errMsg(err, 'Could not delete user'))
    } finally {
      setDelBusy(false)
    }
  }

  /* ------------------------------ filtering ------------------------------ */
  const q = query.trim().toLowerCase()
  const searched = useMemo(
    () =>
      users.filter((u) => {
        if (!q) return true
        const text = [u.name, u.email, u.role, u.manager?.name].filter(Boolean).join(' ').toLowerCase()
        return text.includes(q)
      }),
    [users, q]
  )
  const counts = {
    admin: searched.filter((u) => u.role === 'admin').length,
    user: searched.filter((u) => u.role === 'user').length,
    INACTIVE: searched.filter((u) => !u.isActive).length,
  }
  const shown = searched.filter((u) => {
    if (filter === 'ALL') return true
    if (filter === 'INACTIVE') return !u.isActive
    return u.role === filter
  })
  const grouped = filter === 'ALL'
  const departments = ROLES.map((r) => ({ role: r, members: searched.filter((u) => u.role === r) })).filter(
    (d) => d.members.length
  )

  const summary = stats && [
    ['Users', stats.users],
    ['Admins', stats.admins],
    ['Deactivated', stats.inactive, stats.inactive ? 'bad' : null],
    ['Tasks', stats.tasks],
    ['Overdue', stats.overdue, stats.overdue ? 'bad' : null],
  ]

  /* -------------------------------- card -------------------------------- */
  const renderCard = (u) => {
    const isMe = u.id === me?.id
    const reports = users.filter((x) => x.manager?.id === u.id)
    return (
      <div key={u.id} className={`au-card${u.isActive ? '' : ' banned'}`}>
        <div className="au-card-top">
          <div className="au-avatar"><span>{initialsOf(u.name)}</span></div>
          <div className="au-id">
            <h3>
              {u.name}
              {isMe && <span className="au-you">You</span>}
              {!u.isActive && <span className="au-banned-tag">Deactivated</span>}
            </h3>
            <span className={`au-role ${u.role}`}>{roleLabel(u.role)}</span>
          </div>

          <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${u.name}`} onClick={() => setEditUser(u)}>
            <Pencil size={15} />
          </button>
          <button type="button" className="icon-btn" title="Change password" aria-label={`Change password for ${u.name}`} onClick={() => openPw(u)}>
            <KeyRound size={15} />
          </button>
          {!isMe && (
            <button
              type="button"
              className={`icon-btn${u.isActive ? ' icon-btn--danger' : ''}`}
              title={u.isActive ? 'Deactivate' : 'Reactivate'}
              aria-label={`${u.isActive ? 'Deactivate' : 'Reactivate'} ${u.name}`}
              onClick={() => toggleActive(u)}
            >
              {u.isActive ? <Ban size={15} /> : <ShieldCheck size={15} />}
            </button>
          )}
          {!isMe && (
            <button type="button" className="icon-btn icon-btn--danger" title="Delete" aria-label={`Delete ${u.name}`} onClick={() => setDelTarget(u)}>
              <Trash2 size={15} />
            </button>
          )}
        </div>

        <dl className="au-meta">
          <div><dt><Mail size={14} /> Email</dt><dd>{u.email}</dd></div>
          <div><dt><UserCheck size={14} /> Reporting Manager</dt><dd>{u.manager?.name || '—'}</dd></div>
          <div><dt><CalendarDays size={14} /> Joined</dt><dd>{fmtJoined(u.createdAt)}</dd></div>
        </dl>

        {reports.length > 0 && (
          <div className="au-companies">
            <span>Team ({reports.length})</span>
            <div>
              {reports.map((r) => (
                <span key={r.id} className="au-chip" title={`${r.name} (${r.email})`}>{r.name}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  /* ------------------------------- render ------------------------------- */
  return (
    <div className="admin-window au-page">
      <header className="admin-header">
        <div>
          <h1>Users</h1>
          <p className="content__date">Add people, manage roles and control who can sign in.</p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => { adding ? closeForm() : setAdding(true); clearNotes() }}
        >
          {adding ? <><X size={16} /> Close</> : <><UserPlus size={16} /> Add User</>}
        </button>
      </header>

      {summary && (
        <dl className="att-summary au-summary">
          {summary.map(([label, value, tone]) => (
            <div key={label}>
              <dd className={tone ? `att-summary__${tone}` : ''}>{value}</dd>
              <dt>{label}</dt>
            </div>
          ))}
        </dl>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      {created && <p className="success-message" role="status">{created}</p>}

      {adding && (
        <form className="au-form" onSubmit={addUser}>
          <div className="au-form-head">
            <h3><UserPlus size={17} /> New User</h3>
            <p>Fields marked * are required.</p>
          </div>
          <div className="au-form-body">
            <div className="au-avatar-pick">
              <div className="au-avatar-preview"><span>{initialsOf(form.name)}</span></div>
              <small>Initials are used as the profile picture</small>
            </div>
            <div className="au-fields">
              <label className="x-field">
                <span>Full Name *</span>
                <input name="name" value={form.name} onChange={handleChange} required maxLength={80} placeholder="e.g. Priya Sharma" />
              </label>
              <label className="x-field">
                <span>Email *</span>
                <input name="email" type="email" value={form.email} onChange={handleChange} required placeholder="name@company.com" />
              </label>
              <label className="x-field">
                <span>Password *</span>
                <div className="au-password">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={handleChange}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                  />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
              <label className="x-field">
                <span>Reporting Manager</span>
                <select name="manager" value={form.manager} onChange={handleChange}>
                  <option value="">Not assigned</option>
                  {users.filter((u) => u.isActive).map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="au-roles">
            <span>Assign Role *</span>
            <div className="au-role-pills">
              {ROLES.map((role) => (
                <label key={role} className={form.role === role ? 'active' : ''}>
                  <input type="radio" name="role" value={role} checked={form.role === role} onChange={handleChange} />
                  {roleLabel(role)}
                </label>
              ))}
            </div>
          </div>
          <div className="au-form-actions">
            <button type="button" className="btn" onClick={closeForm} disabled={busy}>Cancel</button>
            <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'Adding…' : 'Add User'}</button>
          </div>
        </form>
      )}

      {!loading && users.length > 0 && (
        <div className="au-toolbar">
          <div className="au-search">
            <Search size={16} className="au-search-icon" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setQuery('') }}
              placeholder="Search by name, email or role…"
              aria-label="Search users"
              autoComplete="off"
            />
            {query && (
              <button type="button" className="au-search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>
          <span className="au-search-count" aria-live="polite">
            {q ? `${shown.length} of ${users.length}` : users.length} {users.length === 1 ? 'user' : 'users'}
          </span>
        </div>
      )}

      {!loading && users.length > 0 && (
        <div className="au-filters">
          {[['ALL', 'All', searched.length], ['admin', 'Admin', counts.admin], ['user', 'User', counts.user], ['INACTIVE', 'Deactivated', counts.INACTIVE]].map(
            ([key, label, n]) => (
              <button key={key} type="button" className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>
                {label} <em>{n}</em>
              </button>
            )
          )}
        </div>
      )}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : users.length === 0 ? (
        <div className="au-empty">
          <Users size={30} />
          <p>No users yet. Press “Add User” to create the first one.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="au-empty">
          <Search size={30} />
          <p>{q ? `No users match “${query.trim()}”.` : 'No users in this view.'}</p>
          <button type="button" className="btn" onClick={() => { setQuery(''); setFilter('ALL') }}>Clear filters</button>
        </div>
      ) : grouped ? (
        <div className="au-depts">
          {departments.map((d) => (
            <section key={d.role} className="au-dept">
              <div className="au-dept-head">
                <h2>{roleLabel(d.role)}</h2>
                <em>{d.members.length} {d.members.length === 1 ? 'user' : 'users'}</em>
              </div>
              <div className="au-list">{d.members.map(renderCard)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className="au-list">{shown.map(renderCard)}</div>
      )}

      {editUser && <UserModal user={editUser} users={users} onClose={() => setEditUser(null)} onSaved={onSaved} />}

      {pwTarget && (
        <div className="modal-overlay" onClick={closePw}>
          <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={confirmPw}>
            <div className="au-ban-head">
              <span><KeyRound size={20} /></span>
              <div>
                <h3>Change password</h3>
                <p>Set a new password for {pwTarget.name} ({pwTarget.email}).</p>
              </div>
            </div>
            <div className="form-grid">
              {pwError && <p className="form-error" role="alert">{pwError}</p>}
              <label className="x-field">
                <span>New password *</span>
                <div className="au-password">
                  <input
                    type={pwShow ? 'text' : 'password'}
                    value={pw.next}
                    onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))}
                    minLength={6}
                    maxLength={72}
                    required
                    autoFocus
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                  />
                  <button type="button" onClick={() => setPwShow((v) => !v)} aria-label={pwShow ? 'Hide password' : 'Show password'}>
                    {pwShow ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
              <label className="x-field">
                <span>Confirm new password *</span>
                <input
                  type={pwShow ? 'text' : 'password'}
                  value={pw.confirm}
                  onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))}
                  minLength={6}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                  placeholder="Type it again"
                />
              </label>
            </div>
            <div className="modal__footer">
              <button type="button" className="btn" onClick={closePw} disabled={pwBusy}>Cancel</button>
              <button type="submit" className="btn btn--primary" disabled={pwBusy || !pw.next || !pw.confirm}>
                {pwBusy ? 'Saving…' : 'Change password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {delTarget && (
        <div className="modal-overlay" onClick={() => setDelTarget(null)}>
          <div className="modal modal--narrow" onClick={(e) => e.stopPropagation()}>
            <div className="au-ban-head">
              <span><Trash2 size={20} /></span>
              <div>
                <h3>Delete {delTarget.name}?</h3>
                <p>Their tasks and attendance sessions will be deleted too. This cannot be undone.</p>
              </div>
            </div>
            <div className="modal__footer">
              <button type="button" className="btn" onClick={() => setDelTarget(null)} disabled={delBusy}>Cancel</button>
              <button type="button" className="btn btn--danger" onClick={confirmDelete} disabled={delBusy}>
                {delBusy ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
