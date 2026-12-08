import { useCallback, useEffect, useMemo, useState } from 'react'
<<<<<<< HEAD
import { useNavigate, useOutletContext } from 'react-router-dom'
import axios from 'axios'
import {
=======
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import {
  ArrowLeft,
  LogOut,
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
  Pencil,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import UserModal from '../components/UserModal'
<<<<<<< HEAD
=======
import ConfirmLogoutModal from '../components/ConfirmLogoutModal'
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
import '../styles/admin.css'

const api = { withCredentials: true }

export default function AdminPanel() {
  const navigate = useNavigate()
<<<<<<< HEAD
  const { me } = useOutletContext()
=======
  const [me, setMe] = useState(null)
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null) // null | { user: null | User }
  const [confirmId, setConfirmId] = useState(null)
<<<<<<< HEAD
=======
  const [confirmingLogout, setConfirmingLogout] = useState(false)
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
<<<<<<< HEAD
      const [usersRes, statsRes] = await Promise.all([
        axios.get('/api/admin/users', api),
        axios.get('/api/admin/stats', api),
      ])
=======
      const [meRes, usersRes, statsRes] = await Promise.all([
        axios.get('/api/auth/me', api),
        axios.get('/api/admin/users', api),
        axios.get('/api/admin/stats', api),
      ])
      setMe(meRes.data)
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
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
    // Defer so the fetch's setState calls don't run synchronously in the effect.
    const t = setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  const refreshStats = () =>
    axios.get('/api/admin/stats', api).then((r) => setStats(r.data)).catch(() => {})

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    )
  }, [users, query])

  const onSaved = (saved, wasEdit) => {
    setUsers((list) =>
      wasEdit ? list.map((u) => (u.id === saved.id ? saved : u)) : [saved, ...list]
    )
    setModal(null)
    refreshStats()
  }

  const toggleActive = async (u) => {
    setError('')
    try {
      const { data } = await axios.patch(`/api/admin/users/${u.id}`, { isActive: !u.isActive }, api)
      setUsers((list) => list.map((x) => (x.id === data.id ? data : x)))
      refreshStats()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user')
    }
  }

  const remove = async (u) => {
    setError('')
    try {
      await axios.delete(`/api/admin/users/${u.id}`, api)
      setUsers((list) => list.filter((x) => x.id !== u.id).map((x) =>
        x.manager?.id === u.id ? { ...x, manager: null } : x
      ))
      setConfirmId(null)
      refreshStats()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete user')
    }
  }

<<<<<<< HEAD
  if (loading) return <div className="admin-loading">Loading users…</div>
=======
  const logout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, api)
    } finally {
      navigate('/login', { replace: true })
    }
  }

  if (loading) return <div className="loading">Loading admin panel…</div>
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324

  const cards = stats && [
    { label: 'Total Users', value: stats.users, hint: 'Registered accounts', icon: Users },
    { label: 'Admins', value: stats.admins, hint: 'With full access', icon: ShieldCheck },
    {
      label: 'Deactivated',
      value: stats.inactive,
      hint: stats.inactive ? 'Cannot sign in' : 'Everyone can sign in',
      hintTone: stats.inactive ? 'bad' : 'good',
    },
    { label: 'Total Tasks', value: stats.tasks, hint: 'Across all users' },
    {
      label: 'Overdue',
      value: stats.overdue,
      hint: stats.overdue ? 'Past due date' : 'Nothing overdue',
      hintTone: stats.overdue ? 'bad' : 'good',
    },
  ]

  return (
<<<<<<< HEAD
    <>
      <div className="admin-window">
        <header className="admin-header">
          <div>
            <h1>Users</h1>
            <p className="content__date">Add people, manage roles and control who can sign in</p>
=======
    <div className="app-bg admin-page">
      <div className="admin-window">
        <header className="admin-header">
          <div>
            <Link to="/" className="admin-back">
              <ArrowLeft size={14} /> Back to dashboard
            </Link>
            <h1>Admin Panel</h1>
            <p className="content__date">Manage users and access for NEURO</p>
          </div>
          <div className="admin-header__right">
            {me && <span className="admin-me">{me.name}</span>}
            <button type="button" className="btn" onClick={() => setConfirmingLogout(true)}>
              <LogOut size={15} /> Logout
            </button>
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
          </div>
        </header>

        {error && <p className="form-error" role="alert">{error}</p>}

        {cards && (
          <section>
            <h2 className="section-title">Overview</h2>
            <div className="stats-grid">
              {cards.map((c) => (
                <StatCard key={c.label} {...c} />
              ))}
            </div>
          </section>
        )}

        <section>
          <div className="admin-toolbar">
            <h2 className="section-title">Users ({filtered.length})</h2>
            <div className="admin-toolbar__actions">
              <div className="search">
                <Search size={14} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or email"
                />
              </div>
              <button type="button" className="btn btn--primary" onClick={() => setModal({ user: null })}>
                <UserPlus size={15} /> Add user
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="user-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Manager</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      {query ? 'No users match your search.' : 'No users yet.'}
                    </td>
                  </tr>
                )}
                {filtered.map((u) => {
                  const isSelf = u.id === me?.id
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="user-cell">
                          <div className="user-cell__avatar">
                            {u.name.split(/\s+/).map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                          </div>
                          <div>
                            <p className="user-cell__name">
                              {u.name} {isSelf && <em>(you)</em>}
                            </p>
                            <p className="user-cell__email">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge--${u.role}`}>{u.role}</span>
                      </td>
                      <td>{u.manager?.name || '—'}</td>
                      <td>
                        <span className={`badge ${u.isActive ? 'badge--active' : 'badge--inactive'}`}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td>{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                      <td>
                        <div className="row-actions">
                          {confirmId === u.id ? (
                            <>
                              <span className="row-actions__confirm">Delete user and their tasks?</span>
                              <button type="button" className="btn btn--danger btn--sm" onClick={() => remove(u)}>
                                Delete
                              </button>
                              <button type="button" className="btn btn--sm" onClick={() => setConfirmId(null)}>
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Edit"
                                aria-label={`Edit ${u.name}`}
                                onClick={() => setModal({ user: u })}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title={u.isActive ? 'Deactivate' : 'Activate'}
                                aria-label={`${u.isActive ? 'Deactivate' : 'Activate'} ${u.name}`}
                                onClick={() => toggleActive(u)}
                                disabled={isSelf}
                              >
                                <Power size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn--danger"
                                title="Delete"
                                aria-label={`Delete ${u.name}`}
                                onClick={() => setConfirmId(u.id)}
                                disabled={isSelf}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

<<<<<<< HEAD
=======
      {confirmingLogout && (
        <ConfirmLogoutModal onConfirm={logout} onCancel={() => setConfirmingLogout(false)} />
      )}

>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
      {modal && (
        <UserModal
          user={modal.user}
          users={users}
          onClose={() => setModal(null)}
          onSaved={onSaved}
        />
      )}
<<<<<<< HEAD
    </>
=======
    </div>
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
  )
}
