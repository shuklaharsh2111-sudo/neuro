import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Ban, Eye, EyeOff, KeyRound, Search, ShieldCheck, Trash2, UserPlus, Users, UserCheck, X } from 'lucide-react'
import PanelSidebar from '../components/PanelSidebar'
import TaskManagement from './TaskManagement'
import { ListChecks, ClipboardList } from 'lucide-react'
import TopNavbar from '../components/TopNavbar'
import StatCard from '../components/StatCard'
import ConfirmLogoutModal from '../components/ConfirmLogoutModal'
import SuperAdminWorkforce from './SuperAdminWorkforce'
import HolidayCalendar from '../components/HolidayCalendar'
import { homeFor } from '../utils/roles'
import '../styles/admin.css'
import '../styles/adminshell.css'
import '../styles/adminusers.css'
import '../styles/dark.generated.css'
import '../styles/theme.css'
import AttendancePage from './AttendancePage'

// Employee action requests live in the Workforce section (see SuperAdminWorkforce),
// so there is no separate requests page in the sidebar any more.
const NAV = [
  { to: '/superadmin/attendance', label: 'Attendance', icon: UserCheck },
  { to: '/superadmin/workforce', label: 'Workforce', icon: Users },
  { to: '/superadmin/tasks', label: 'Task Management', icon: ListChecks },
  { to: '/superadmin/my-tasks', label: 'My Tasks', icon: ClipboardList }
]
const api = (path) => `/api/superadmin${path}`
const opts = { withCredentials: true }
const errorText = (err, fallback) => err.response?.data?.message || fallback
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const initialsOf = (name = '') => name.trim().split(/\s+/).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'A'

const EMPTY_FORM = { name: '', email: '', password: '' }

function PasswordInput({ value, onChange, show, onToggle, autoFocus }) {
  return (
    <div className="au-password">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        maxLength={72}
        required
        autoFocus={autoFocus}
        autoComplete="new-password"
        placeholder="At least 8 characters, with a letter and a number"
      />
      <button type="button" onClick={onToggle} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

export default function SuperAdminPanel() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // Old /superadmin/requests links/bookmarks: the section now lives in Workforce.
  const onRequests = pathname.startsWith('/superadmin/requests')
  const onWorkforce = pathname.startsWith('/superadmin/workforce')
  const onAttendance = pathname === '/superadmin' || pathname.startsWith('/superadmin/attendance')
  const [me, setMe] = useState(null)
  const [overview, setOverview] = useState(null)
  const [admins, setAdmins] = useState([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState(null) // { type: 'create' | 'password' | 'delete', admin? }
  const [form, setForm] = useState(EMPTY_FORM)
  const [showPw, setShowPw] = useState(false)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmingLogout, setConfirmingLogout] = useState(false)

  const load = useCallback(async () => {
    try {
      const [ov, list] = await Promise.all([axios.get(api('/overview'), opts), axios.get(api('/admins'), opts)])
      setOverview(ov.data)
      setAdmins(list.data)
      setError('')
    } catch (err) {
      if (err.response?.status === 401) navigate('/login', { replace: true, state: { from: '/superadmin' } })
      else setError(errorText(err, 'Could not reach the server. Is the backend running?'))
    }
  }, [navigate])

  // Only the super admin may be here.
  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/auth/me', opts)
      .then(({ data }) => {
        if (cancelled) return
        if (data.role !== 'superadmin') navigate(homeFor(data.role), { replace: true })
        else {
          setMe(data)
          load()
        }
      })
      .catch(() => !cancelled && navigate('/login', { replace: true, state: { from: '/superadmin' } }))
    return () => {
      cancelled = true
    }
  }, [navigate, load])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? admins.filter((a) => a.name.toLowerCase().includes(q) || a.email.includes(q)) : admins
  }, [admins, query])

  const openModal = (next) => {
    setForm(EMPTY_FORM)
    setShowPw(false)
    setFormError('')
    setNotice('')
    setModal(next)
  }
  const closeModal = () => !busy && setModal(null)

  // Runs one request; keeps the dialog open with the server's message if it fails.
  const run = async (request, fallback, done) => {
    setBusy(true)
    setFormError('')
    try {
      await request()
      setModal(null)
      if (done) setNotice(done)
      await load()
    } catch (err) {
      setFormError(errorText(err, fallback))
    } finally {
      setBusy(false)
    }
  }

  const createAdmin = (e) => {
    e.preventDefault()
    run(() => axios.post(api('/admins'), form, opts), 'Could not create the admin.', `${form.name.trim()} was added as an admin.`)
  }
  const resetPassword = (e) => {
    e.preventDefault()
    const { admin } = modal
    run(() => axios.patch(api(`/admins/${admin.id}`), { password: form.password }, opts), 'Could not reset the password.', `Password changed for ${admin.name}.`)
  }
  const deleteAdmin = () => {
    const { admin } = modal
    run(() => axios.delete(api(`/admins/${admin.id}`), opts), 'Could not delete the admin.', `${admin.name} was deleted.`)
  }

  const toggleActive = async (admin) => {
    setNotice('')
    try {
      await axios.patch(api(`/admins/${admin.id}`), { isActive: !admin.isActive }, opts)
      await load()
    } catch (err) {
      setError(errorText(err, 'Could not update the admin.'))
    }
  }

  const logout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, opts)
    } finally {
      navigate('/login', { replace: true })
    }
  }

  if (!me) return <div className="admin-loading">{error || 'Loading super admin panel…'}</div>

  if (onRequests) return <Navigate to="/superadmin/workforce" replace />

  const cards = overview
    ? [
      { label: 'Admins', value: overview.admins, hint: 'With full access', icon: ShieldCheck },
      { label: 'HR', value: overview.hr, hint: 'HR accounts' },
      { label: 'Workforce', value: overview.staff, hint: 'Regular accounts', icon: Users },
      {
        label: 'Deactivated',
        value: overview.inactive,
        hint: overview.inactive ? 'Cannot sign in' : 'Everyone can sign in',
        hintTone: overview.inactive ? 'bad' : 'good'
      },
      { label: 'Total Tasks', value: overview.tasks, hint: 'Across all users' }
    ]
    : []

  return (
    <div className="app-bg">
      <div className="app-window admin-shell">
        <PanelSidebar
          me={me}
          nav={NAV}
          workspace="Super Admin Workspace"
          sectionLabel="SUPER ADMIN"
          navLabel="Super admin sections"
          fallbackTitle="Super Admin"
          onLogout={() => setConfirmingLogout(true)}
          showSettings={false}
        />

        <div className="panel-column">
          <TopNavbar user={me} actions={<HolidayCalendar canManage />} />

          <main className="content admin-content">
            {pathname.startsWith('/superadmin/my-tasks') ? (
              <TaskManagement key="mine" me={me} view="mine" />
            ) : pathname.startsWith('/superadmin/tasks') ? (
              <TaskManagement me={me} />
            ) : onAttendance ? (
              <AttendancePage base="/api/superadmin/attendance" />
            ) : onWorkforce ? (
              <SuperAdminWorkforce me={me} onChanged={load} />
            ) : (
              <div className="admin-window au-page">
                <header className="admin-header">
                  <div>
                    <h1>Admin Management</h1>
                    <p className="content__date">Create administrators, reset their passwords and control their access.</p>
                  </div>

                  <div className="admin-header__right">
                    <button type="button" className="btn btn--primary" onClick={() => openModal({ type: 'create' })}>
                      <UserPlus size={16} /> Add Admin
                    </button>
                  </div>
                </header>

                {error && <p className="form-error" role="alert">{error}</p>}
                {notice && <p className="success-message" role="status">{notice}</p>}

                {overview && (
                  <section className="au-overview">
                    <h2 className="section-title">Overview</h2>
                    <div className="stats-grid">
                      {cards.map((card) => (
                        <StatCard key={card.label} {...card} />
                      ))}
                    </div>
                  </section>
                )}

                <div className="au-toolbar au-toolbar--wide">
                  <div className="au-search au-search--wide">
                    <Search size={16} className="au-search-icon" aria-hidden="true" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
                      placeholder="Search admins by name or email"
                      aria-label="Search admins"
                      autoComplete="off"
                    />
                    {query && (
                      <button type="button" className="au-search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {shown.length === 0 ? (
                  <div className="au-empty">
                    {admins.length ? <Search size={30} /> : <ShieldCheck size={30} />}
                    <p>{admins.length ? `No admins match "${query.trim()}".` : 'No admin accounts yet. Press “Add Admin” to create the first one.'}</p>
                  </div>
                ) : (
                  <div className="au-table-card">
                    <div className="au-table-scroll">
                      <table className="au-table">
                        <thead>
                          <tr>
                            <th>ADMIN</th>
                            <th>Workforce ID</th>
                            <th>ADDED</th>
                            <th>STATUS</th>
                            <th aria-label="Actions" />
                          </tr>
                        </thead>
                        <tbody>
                          {shown.map((a) => (
                            <tr key={a.id} className={a.isActive ? '' : 'is-inactive'}>
                              <td>
                                <div className="au-emp-cell">
                                  <div className="au-emp-avatar">
                                    <span>{initialsOf(a.name)}</span>
                                  </div>
                                  <div className="au-emp-info">
                                    <div className="au-emp-name">
                                      <strong>{a.name}</strong>
                                    </div>
                                    <span className="au-emp-email">{a.email}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="au-td-muted">{a.employeeId || '—'}</td>
                              <td className="au-td-muted au-nowrap">{fmtDate(a.createdAt)}</td>
                              <td>
                                {a.isActive ? (
                                  <span className="au-status-pill au-status-pill--online">ACTIVE</span>
                                ) : (
                                  <span className="au-status-pill au-status-pill--absent">DEACTIVATED</span>
                                )}
                              </td>
                              <td>
                                <div className="au-row-actions">
                                  <button type="button" className="icon-btn" title="Change password" aria-label={`Change password for ${a.name}`} onClick={() => openModal({ type: 'password', admin: a })}>
                                    <KeyRound size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className={`icon-btn${a.isActive ? ' icon-btn--danger' : ''}`}
                                    title={a.isActive ? 'Deactivate' : 'Reactivate'}
                                    aria-label={`${a.isActive ? 'Deactivate' : 'Reactivate'} ${a.name}`}
                                    onClick={() => toggleActive(a)}
                                  >
                                    {a.isActive ? <Ban size={15} /> : <ShieldCheck size={15} />}
                                  </button>
                                  <button type="button" className="icon-btn icon-btn--danger" title="Delete" aria-label={`Delete ${a.name}`} onClick={() => openModal({ type: 'delete', admin: a })}>
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {modal?.type === 'create' && (
                  <div className="modal-overlay" onClick={closeModal}>
                    <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={createAdmin}>
                      <div className="au-ban-head">
                        <span><UserPlus size={20} /></span>
                        <div>
                          <h3>Add admin</h3>
                          <p>The new admin gets full access to the admin panel.</p>
                        </div>
                      </div>

                      <div className="form-grid">
                        {formError && <p className="form-error" role="alert">{formError}</p>}
                        <label className="x-field">
                          <span>Name *</span>
                          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus maxLength={100} />
                        </label>
                        <label className="x-field">
                          <span>Email *</span>
                          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="off" />
                        </label>
                        <label className="x-field">
                          <span>Password *</span>
                          <PasswordInput value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} show={showPw} onToggle={() => setShowPw((v) => !v)} />
                        </label>
                      </div>

                      <div className="modal__footer">
                        <button type="button" className="btn" onClick={closeModal} disabled={busy}>Cancel</button>
                        <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'Adding…' : 'Add admin'}</button>
                      </div>
                    </form>
                  </div>
                )}

                {modal?.type === 'password' && (
                  <div className="modal-overlay" onClick={closeModal}>
                    <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={resetPassword}>
                      <div className="au-ban-head">
                        <span><KeyRound size={20} /></span>
                        <div>
                          <h3>Change password</h3>
                          <p>Set a new password for {modal.admin.name} ({modal.admin.email}). They will be signed out.</p>
                        </div>
                      </div>

                      <div className="form-grid">
                        {formError && <p className="form-error" role="alert">{formError}</p>}
                        <label className="x-field">
                          <span>New password *</span>
                          <PasswordInput value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} show={showPw} onToggle={() => setShowPw((v) => !v)} autoFocus />
                        </label>
                      </div>

                      <div className="modal__footer">
                        <button type="button" className="btn" onClick={closeModal} disabled={busy}>Cancel</button>
                        <button type="submit" className="btn btn--primary" disabled={busy || !form.password}>{busy ? 'Saving…' : 'Change password'}</button>
                      </div>
                    </form>
                  </div>
                )}

                {modal?.type === 'delete' && (
                  <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal modal--narrow" onClick={(e) => e.stopPropagation()}>
                      <div className="au-ban-head">
                        <span><Trash2 size={20} /></span>
                        <div>
                          <h3>Delete {modal.admin.name}?</h3>
                          <p>Their tasks and attendance sessions will be deleted too. This cannot be undone.</p>
                        </div>
                      </div>

                      {formError && <p className="form-error" role="alert">{formError}</p>}

                      <div className="modal__footer">
                        <button type="button" className="btn" onClick={closeModal} disabled={busy}>Cancel</button>
                        <button type="button" className="btn btn--danger" onClick={deleteAdmin} disabled={busy}>{busy ? 'Deleting…' : 'Yes, delete'}</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {confirmingLogout && (
        <ConfirmLogoutModal onConfirm={logout} onCancel={() => setConfirmingLogout(false)} />
      )}
    </div>
  )
}
