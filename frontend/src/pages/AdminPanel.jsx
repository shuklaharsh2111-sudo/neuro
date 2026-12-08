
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
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X
} from 'lucide-react'
import Sidebar from '../components/Sidebar'
import StatCard from '../components/StatCard'
import CompanyLogos from '../components/CompanyLogos'
import UserModal from '../components/UserModal'
import '../styles/admin.css'
import '../styles/adminusers.css'

const api = { withCredentials: true }
const ROLES = ['admin', 'user']

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'user',
  manager: ''
}

const getId = value => {
  if (!value) return ''
  if (typeof value === 'object') return value.id || value._id || ''
  return value
}

const roleLabel = role =>
  role ? role.charAt(0).toUpperCase() + role.slice(1) : '—'

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || 'U'

const fmtJoined = dateValue => {
  const date = dateValue ? new Date(dateValue) : null

  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : '—'
}

const errMsg = (err, fallback = 'Something went wrong. Is the server running?') =>
  err.response?.data?.message || fallback

export default function AdminPanel() {
  const navigate = useNavigate()
  const outletContext = useOutletContext() || {}
  const me = outletContext.me || JSON.parse(localStorage.getItem('user') || 'null')

  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [created, setCreated] = useState('')

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [activeSection, setActiveSection] = useState('users')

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
    setError('')

    try {
      const [usersRes, statsRes] = await Promise.all([
        axios.get('/api/admin/users', api),
        axios.get('/api/admin/stats', api)
      ])

      const userList = Array.isArray(usersRes.data) ? usersRes.data : []

      setUsers(userList)
      setStats(statsRes.data)
    } catch (err) {
      const status = err.response?.status

      if (status === 401) {
        navigate('/login', {
          replace: true,
          state: { from: '/admin' }
        })
      } else if (status === 403) {
        navigate('/', { replace: true })
      } else {
        setError(errMsg(err, 'Could not load admin data. Is the server running?'))
      }
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    const timer = setTimeout(load, 0)
    return () => clearTimeout(timer)
  }, [load])

  const refreshStats = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/admin/stats', api)
      setStats(data)
    } catch {
      // Stats refresh is optional after an action.
    }
  }, [])

  const clearNotes = () => {
    setError('')
    setCreated('')
  }

  const handleChange = e => {
    setForm(current => ({
      ...current,
      [e.target.name]: e.target.value
    }))
  }

  const closeForm = () => {
    setAdding(false)
    setForm(emptyForm)
    setShowPassword(false)
  }

  const addUser = async e => {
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
          manager: form.manager || null
        },
        api
      )

      setUsers(list => [data, ...list])
      setCreated(`${data.name} was added. They can log in with ${data.email}.`)
      closeForm()
      await refreshStats()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  const onSaved = async (saved, wasEdit) => {
    const savedId = getId(saved)

    if (savedId) {
      setUsers(list =>
        wasEdit
          ? list.map(u => getId(u) === savedId ? { ...u, ...saved } : u)
          : [saved, ...list.filter(u => getId(u) !== savedId)]
      )
    }

    setEditUser(null)
    setCreated(wasEdit ? 'User profile updated successfully.' : 'User created successfully.')
    await load()
  }

  const toggleActive = async u => {
    clearNotes()

    try {
      const { data } = await axios.patch(
        `/api/admin/users/${getId(u)}`,
        { isActive: !u.isActive },
        api
      )

      setUsers(list =>
        list.map(x => getId(x) === getId(data) ? { ...x, ...data } : x)
      )

      setCreated(
        data.isActive
          ? `${data.name} was reactivated.`
          : `${data.name} was deactivated.`
      )

      await refreshStats()
    } catch (err) {
      setError(errMsg(err, 'Could not update user'))
    }
  }

  const openPw = u => {
    setPwTarget(u)
    setPw({ next: '', confirm: '' })
    setPwShow(false)
    setPwError('')
    clearNotes()
  }

  const closePw = () => {
    setPwTarget(null)
    setPw({ next: '', confirm: '' })
    setPwShow(false)
    setPwError('')
  }

  const confirmPw = async e => {
    e.preventDefault()

    if (pw.next.length < 6) {
      setPwError('Password must be at least 6 characters.')
      return
    }

    if (pw.next !== pw.confirm) {
      setPwError('The two passwords do not match.')
      return
    }

    setPwBusy(true)
    setPwError('')

    try {
      await axios.patch(
        `/api/admin/users/${getId(pwTarget)}`,
        { password: pw.next },
        api
      )

      setCreated(`Password changed for ${pwTarget.name}.`)
      closePw()
    } catch (err) {
      setPwError(errMsg(err, 'Could not change password'))
    } finally {
      setPwBusy(false)
    }
  }

  const confirmDelete = async () => {
    const user = delTarget

    if (!user) return

    setDelBusy(true)
    clearNotes()

    try {
      await axios.delete(`/api/admin/users/${getId(user)}`, api)

      setUsers(list =>
        list
          .filter(x => getId(x) !== getId(user))
          .map(x => ({
            ...x,
            manager: getId(x.manager) === getId(user) ? null : x.manager
          }))
      )

      setDelTarget(null)
      setCreated(`${user.name} was deleted.`)

      await refreshStats()
    } catch (err) {
      setError(errMsg(err, 'Could not delete user'))
    } finally {
      setDelBusy(false)
    }
  }

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase()

    return users.filter(u => {
      if (!q) return true

      const text = [
        u.name,
        u.email,
        u.employeeId,
        u.role,
        u.manager?.name,
        u.employment?.department,
        u.employment?.designation,
        u.personal?.mobile,
        u.personal?.personalEmail
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return text.includes(q)
    })
  }, [users, query])

  const counts = {
    admin: searched.filter(u => u.role === 'admin').length,
    user: searched.filter(u => u.role === 'user').length,
    INACTIVE: searched.filter(u => !u.isActive).length
  }

  const shown = searched.filter(u => {
    if (filter === 'ALL') return true
    if (filter === 'INACTIVE') return !u.isActive
    return u.role === filter
  })

  const grouped = filter === 'ALL'

  const departments = ROLES
    .map(role => ({
      role,
      members: shown.filter(u => u.role === role)
    }))
    .filter(group => group.members.length)

  const cards = stats && [
    {
      label: 'Total Users',
      value: stats.users,
      hint: 'Registered accounts',
      icon: Users
    },
    {
      label: 'Admins',
      value: stats.admins,
      hint: 'With full access',
      icon: ShieldCheck
    },
    {
      label: 'Deactivated',
      value: stats.inactive,
      hint: stats.inactive ? 'Cannot sign in' : 'Everyone can sign in',
      hintTone: stats.inactive ? 'bad' : 'good'
    },
    {
      label: 'Total Tasks',
      value: stats.tasks,
      hint: 'Across all users'
    },
    {
      label: 'Overdue',
      value: stats.overdue,
      hint: stats.overdue ? 'Past due date' : 'Nothing overdue',
      hintTone: stats.overdue ? 'bad' : 'good'
    }
  ]

  const renderCard = u => {
    const isMe = getId(u) === getId(me)
    const reports = users.filter(x => getId(x.manager) === getId(u))

    return (
      <div
        key={getId(u)}
        className={`au-card${u.isActive ? '' : ' banned'}`}
      >
        <div className="au-card-top">
          <div className="au-avatar">
            {u.avatar ? (
              <img src={u.avatar} alt={u.name} />
            ) : (
              <span>{initialsOf(u.name)}</span>
            )}
          </div>

          <div className="au-id">
            <h3>
              {u.name}
              {isMe && <span className="au-you">You</span>}
              {!u.isActive && <span className="au-banned-tag">Deactivated</span>}
            </h3>

            <span className={`au-role ${u.role}`}>
              {roleLabel(u.role)}
            </span>

            {u.employeeId && (
              <small className="au-employee-id">
                {u.employeeId}
              </small>
            )}
          </div>
        </div>

        <div className="au-card-actions">
          <button
            type="button"
            className="icon-btn"
            title="Edit profile"
            aria-label={`Edit ${u.name}`}
            onClick={() => setEditUser(u)}
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            className="icon-btn"
            title="Change password"
            aria-label={`Change password for ${u.name}`}
            onClick={() => openPw(u)}
          >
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
            <button
              type="button"
              className="icon-btn icon-btn--danger"
              title="Delete"
              aria-label={`Delete ${u.name}`}
              onClick={() => setDelTarget(u)}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>

        <dl className="au-meta">
          <div>
            <dt><Mail size={14} /> Email</dt>
            <dd>{u.email}</dd>
          </div>

          <div>
            <dt><UserCheck size={14} /> Reporting Manager</dt>
            <dd>{u.manager?.name || '—'}</dd>
          </div>

          <div>
            <dt><CalendarDays size={14} /> Joined</dt>
            <dd>{fmtJoined(u.employment?.joiningDate || u.createdAt)}</dd>
          </div>

          <div>
            <dt><Users size={14} /> Department</dt>
            <dd>{u.employment?.department || '—'}</dd>
          </div>
        </dl>

        {reports.length > 0 && (
          <div className="au-companies">
            <span>Team ({reports.length})</span>

            <div>
              {reports.map(r => (
                <span
                  key={getId(r)}
                  className="au-chip"
                  title={`${r.name} (${r.email})`}
                >
                  {r.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="app-bg admin-page">
      <div className="admin-layout">
        <Sidebar
          user={me || { name: 'Administrator', role: 'admin' }}
          isAdmin
          activeSection={activeSection}
          onSectionChange={section => {
            setActiveSection(section)
            clearNotes()
          }}
        />

        <main className="admin-window au-page">
          <header className="admin-header">
            <div>
              <h1>
                {activeSection === 'users' && 'Users Management'}
                {activeSection === 'brands' && 'Brands'}
                {activeSection === 'active-brands' && 'Active Brands'}
              </h1>

              <p className="content__date">
                {activeSection === 'users'
                  ? 'Add people, manage employee profiles, roles and access.'
                  : 'Manage and view your brands'}
              </p>
            </div>

            {activeSection === 'users' && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  adding ? closeForm() : setAdding(true)
                  clearNotes()
                }}
              >
                {adding
                  ? <><X size={16} /> Close</>
                  : <><UserPlus size={16} /> Add User</>}
              </button>
            )}

            <div className="admin-header__right">
              {me && <span className="admin-me">{me.name}</span>}
            </div>
          </header>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {created && (
            <p className="success-message" role="status">
              {created}
            </p>
          )}

          {loading ? (
            <p className="muted">Loading…</p>
          ) : (
            <>
              {activeSection === 'users' && (
                <>
                  {cards && (
                    <section className="au-overview">
                      <h2 className="section-title">Overview</h2>

                      <div className="stats-grid">
                        {cards.map(card => (
                          <StatCard key={card.label} {...card} />
                        ))}
                      </div>
                    </section>
                  )}

                  {adding && (
                    <form className="au-form" onSubmit={addUser}>
                      <div className="au-form-head">
                        <h3><UserPlus size={17} /> New User</h3>
                        <p>Fields marked * are required.</p>
                      </div>

                      <div className="au-form-body">
                        <div className="au-avatar-pick">
                          <div className="au-avatar-preview">
                            <span>{initialsOf(form.name)}</span>
                          </div>
                          <small>Initials are used as the profile picture</small>
                        </div>

                        <div className="au-fields">
                          <label className="x-field">
                            <span>Full Name *</span>
                            <input
                              name="name"
                              value={form.name}
                              onChange={handleChange}
                              required
                              maxLength={80}
                              placeholder="e.g. Priya Sharma"
                            />
                          </label>

                          <label className="x-field">
                            <span>Email *</span>
                            <input
                              name="email"
                              type="email"
                              value={form.email}
                              onChange={handleChange}
                              required
                              placeholder="name@company.com"
                            />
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

                              <button
                                type="button"
                                onClick={() => setShowPassword(v => !v)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                              >
                                {showPassword
                                  ? <EyeOff size={16} />
                                  : <Eye size={16} />}
                              </button>
                            </div>
                          </label>

                          <label className="x-field">
                            <span>Reporting Manager</span>

                            <select
                              name="manager"
                              value={form.manager}
                              onChange={handleChange}
                            >
                              <option value="">Not assigned</option>

                              {users
                                .filter(u => u.isActive && getId(u) !== getId(me))
                                .map(m => (
                                  <option key={getId(m)} value={getId(m)}>
                                    {m.name} ({m.email})
                                  </option>
                                ))}
                            </select>
                          </label>
                        </div>
                      </div>

                      <div className="au-roles">
                        <span>Assign Role *</span>

                        <div className="au-role-pills">
                          {ROLES.map(role => (
                            <label
                              key={role}
                              className={form.role === role ? 'active' : ''}
                            >
                              <input
                                type="radio"
                                name="role"
                                value={role}
                                checked={form.role === role}
                                onChange={handleChange}
                              />
                              {roleLabel(role)}
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="au-form-actions">
                        <button
                          type="button"
                          className="btn"
                          onClick={closeForm}
                          disabled={busy}
                        >
                          Cancel
                        </button>

                        <button
                          type="submit"
                          className="btn btn--primary"
                          disabled={busy}
                        >
                          {busy ? 'Adding…' : 'Add User'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="au-toolbar">
                    <div className="au-search">
                      <Search
                        size={16}
                        className="au-search-icon"
                        aria-hidden="true"
                      />

                      <input
                        type="search"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Escape') setQuery('')
                        }}
                        placeholder="Search name, email, employee ID, department..."
                        aria-label="Search users"
                        autoComplete="off"
                      />

                      {query && (
                        <button
                          type="button"
                          className="au-search-clear"
                          aria-label="Clear search"
                          onClick={() => setQuery('')}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <span className="au-search-count" aria-live="polite">
                      {query.trim() ? `${shown.length} of ${users.length}` : users.length}
                      {' '}
                      {users.length === 1 ? 'user' : 'users'}
                    </span>
                  </div>

                  {users.length > 0 && (
                    <div className="au-filters">
                      {[
                        ['ALL', 'All', searched.length],
                        ['admin', 'Admin', counts.admin],
                        ['user', 'User', counts.user],
                        ['INACTIVE', 'Deactivated', counts.INACTIVE]
                      ].map(([key, label, count]) => (
                        <button
                          key={key}
                          type="button"
                          className={filter === key ? 'active' : ''}
                          onClick={() => setFilter(key)}
                        >
                          {label} <em>{count}</em>
                        </button>
                      ))}
                    </div>
                  )}

                  {users.length === 0 ? (
                    <div className="au-empty">
                      <Users size={30} />
                      <p>No users yet. Press “Add User” to create the first one.</p>
                    </div>
                  ) : shown.length === 0 ? (
                    <div className="au-empty">
                      <Search size={30} />
                      <p>
                        {query.trim()
                          ? `No users match "${query.trim()}".`
                          : 'No users in this view.'}
                      </p>

                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setQuery('')
                          setFilter('ALL')
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : grouped ? (
                    <div className="au-depts">
                      {departments.map(group => (
                        <section key={group.role} className="au-dept">
                          <div className="au-dept-head">
                            <h2>{roleLabel(group.role)}</h2>
                            <em>
                              {group.members.length}{' '}
                              {group.members.length === 1 ? 'user' : 'users'}
                            </em>
                          </div>

                          <div className="au-list">
                            {group.members.map(renderCard)}
                          </div>
                        </section>
                      ))}
                    </div>
                  ) : (
                    <div className="au-list">
                      {shown.map(renderCard)}
                    </div>
                  )}
                </>
              )}

              {(activeSection === 'brands' ||
                activeSection === 'active-brands') && (
                <section className="admin-brands-section">
                  <div className="admin-toolbar">
                    <h2 className="section-title">
                      {activeSection === 'brands'
                        ? 'All Brands'
                        : 'Active Brands'}
                    </h2>
                  </div>

                  <CompanyLogos user={me || {}} />
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {editUser && (
        <UserModal
          user={editUser}
          users={users}
          onClose={() => setEditUser(null)}
          onSaved={onSaved}
        />
      )}

      {pwTarget && (
        <div className="modal-overlay" onClick={closePw}>
          <form
            className="modal modal--narrow"
            onClick={e => e.stopPropagation()}
            onSubmit={confirmPw}
          >
            <div className="au-ban-head">
              <span><KeyRound size={20} /></span>

              <div>
                <h3>Change password</h3>
                <p>
                  Set a new password for {pwTarget.name} ({pwTarget.email}).
                </p>
              </div>
            </div>

            <div className="form-grid">
              {pwError && (
                <p className="form-error" role="alert">
                  {pwError}
                </p>
              )}

              <label className="x-field">
                <span>New password *</span>

                <div className="au-password">
                  <input
                    type={pwShow ? 'text' : 'password'}
                    value={pw.next}
                    onChange={e => setPw(p => ({ ...p, next: e.target.value }))}
                    minLength={6}
                    maxLength={72}
                    required
                    autoFocus
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                  />

                  <button
                    type="button"
                    onClick={() => setPwShow(v => !v)}
                    aria-label={pwShow ? 'Hide password' : 'Show password'}
                  >
                    {pwShow
                      ? <EyeOff size={16} />
                      : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="x-field">
                <span>Confirm new password *</span>

                <input
                  type={pwShow ? 'text' : 'password'}
                  value={pw.confirm}
                  onChange={e => setPw(p => ({ ...p, confirm: e.target.value }))}
                  minLength={6}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                  placeholder="Type it again"
                />
              </label>
            </div>

            <div className="modal__footer">
              <button
                type="button"
                className="btn"
                onClick={closePw}
                disabled={pwBusy}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn btn--primary"
                disabled={pwBusy || !pw.next || !pw.confirm}
              >
                {pwBusy ? 'Saving…' : 'Change password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {delTarget && (
        <div
          className="modal-overlay"
          onClick={() => !delBusy && setDelTarget(null)}
        >
          <div
            className="modal modal--narrow"
            onClick={e => e.stopPropagation()}
          >
            <div className="au-ban-head">
              <span><Trash2 size={20} /></span>

              <div>
                <h3>Delete {delTarget.name}?</h3>
                <p>
                  Their tasks and attendance sessions will be deleted too.
                  This cannot be undone.
                </p>
              </div>
            </div>

            <div className="modal__footer">
              <button
                type="button"
                className="btn"
                onClick={() => setDelTarget(null)}
                disabled={delBusy}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn btn--danger"
                onClick={confirmDelete}
                disabled={delBusy}
              >
                {delBusy ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
