
import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Search,
  UserPlus,
  Pencil,
  Power,
  Trash2,
  Users,
  ShieldCheck
} from 'lucide-react'
import Sidebar from '../components/Sidebar'
import StatCard from '../components/StatCard'
import CompanyLogos from '../components/CompanyLogos'
import UserModal from '../components/UserModal'
import ConfirmLogoutModal from '../components/ConfirmLogoutModal'
import '../styles/admin.css'

const api = { withCredentials: true }

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return null
  }
}

function getId(value) {
  if (!value) return ''
  if (typeof value === 'object') return value.id || value._id || ''
  return value
}

export default function AdminPanel() {
  const [me, setMe] = useState(getStoredUser)
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeSection, setActiveSection] = useState('users')

  const load = useCallback(async () => {
    setError('')

    try {
      const [meRes, usersRes, statsRes] = await Promise.all([
        axios.get('/api/auth/me', api),
        axios.get('/api/admin/users', api),
        axios.get('/api/admin/stats', api)
      ])

      const currentUser = meRes.data
      const userList = Array.isArray(usersRes.data) ? usersRes.data : []

      setMe(currentUser)
      setUsers(userList)
      setStats(statsRes.data)
      localStorage.setItem('user', JSON.stringify(currentUser))
    } catch (err) {
      const status = err.response?.status

      if (status === 401) {
        window.location.href = '/login'
      } else if (status === 403) {
        window.location.href = '/'
      } else {
        setError('Could not load admin data. Is the server running?')
      }
    } finally {
      setLoading(false)
    }
  }, [])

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()

    if (!q) return users

    return users.filter(u => {
      const searchable = [
        u.name,
        u.email,
        u.employeeId,
        u.employment?.department,
        u.employment?.designation,
        u.role,
        u.manager?.name,
        u.personal?.mobile,
        u.personal?.personalEmail
      ]

      return searchable.some(value =>
        String(value || '').toLowerCase().includes(q)
      )
    })
  }, [users, query])

  const onSaved = async (saved, wasEdit) => {
    const savedId = getId(saved)

    if (savedId) {
      setUsers(list =>
        wasEdit
          ? list.map(u => getId(u) === savedId ? { ...u, ...saved } : u)
          : [saved, ...list.filter(u => getId(u) !== savedId)]
      )
    }

    setModal(null)
    await load()
  }

  const toggleActive = async u => {
    setError('')

    try {
      const { data } = await axios.patch(
        `/api/admin/users/${getId(u)}`,
        { isActive: !u.isActive },
        api
      )

      setUsers(list =>
        list.map(x => getId(x) === getId(data) ? { ...x, ...data } : x)
      )

      refreshStats()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user')
    }
  }

  const remove = async u => {
    setError('')

    try {
      await axios.delete(`/api/admin/users/${getId(u)}`, api)

      setUsers(list =>
        list
          .filter(x => getId(x) !== getId(u))
          .map(x => ({
            ...x,
            manager: getId(x.manager) === getId(u) ? null : x.manager
          }))
      )

      setConfirmId(null)
      refreshStats()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete user')
    }
  }

  const logout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, api)
    } finally {
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
  }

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

  return (
    <div className="app-bg admin-page">
      <div className="admin-layout">
        <Sidebar
          user={me || { name: 'Administrator', role: 'admin' }}
          isAdmin
          activeSection={activeSection}
          onSectionChange={setActiveSection}
        />

        <main className="admin-window">
          <header className="admin-header">
            <div>
              <h1>
                {activeSection === 'users' && 'Users Management'}
                {activeSection === 'brands' && 'Brands'}
                {activeSection === 'active-brands' && 'Active Brands'}
              </h1>

              <p className="content__date">
                {activeSection === 'users'
                  ? 'Manage users, employee profiles and access for NEURO'
                  : 'Manage and view your brands'}
              </p>
            </div>

            <div className="admin-header__right">
              {me && <span className="admin-me">{me.name}</span>}
            </div>
          </header>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <div className="loading">Loading admin panel…</div>
          ) : (
            <>
              {activeSection === 'users' && (
                <>
                  {cards && (
                    <section>
                      <h2 className="section-title">Overview</h2>

                      <div className="stats-grid">
                        {cards.map(c => (
                          <StatCard key={c.label} {...c} />
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <div className="admin-toolbar">
                      <h2 className="section-title">
                        Employees & Users ({filtered.length})
                      </h2>

                      <div className="admin-toolbar__actions">
                        <div className="search">
                          <Search size={14} />

                          <input
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search name, email, employee ID, department..."
                          />
                        </div>

                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => setModal({ user: null })}
                        >
                          <UserPlus size={15} />
                          Add user
                        </button>
                      </div>
                    </div>

                    <div className="table-wrap">
                      <table className="user-table">
                        <thead>
                          <tr>
                            <th>Employee</th>
                            <th>Employee ID</th>
                            <th>Role</th>
                            <th>Department</th>
                            <th>Manager</th>
                            <th>Status</th>
                            <th>Joined</th>
                            <th aria-label="Actions" />
                          </tr>
                        </thead>

                        <tbody>
                          {filtered.length === 0 && (
                            <tr>
                              <td colSpan={8} className="table-empty">
                                {query
                                  ? 'No users match your search.'
                                  : 'No users yet.'}
                              </td>
                            </tr>
                          )}

                          {filtered.map(u => {
                            const isSelf = getId(u) === getId(me)

                            return (
                              <tr key={getId(u)}>
                                <td>
                                  <div className="user-cell">
                                    <div className="user-cell__avatar">
                                      {u.avatar ? (
                                        <img
                                          src={u.avatar}
                                          alt={u.name}
                                        />
                                      ) : (
                                        u.name
                                          ?.split(/\s+/)
                                          .map(n => n[0])
                                          .slice(0, 2)
                                          .join('')
                                          .toUpperCase()
                                      )}
                                    </div>

                                    <div>
                                      <p className="user-cell__name">
                                        {u.name} {isSelf && <em>(you)</em>}
                                      </p>

                                      <p className="user-cell__email">
                                        {u.email}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td>{u.employeeId || '—'}</td>

                                <td>
                                  <span className={`badge badge--${u.role}`}>
                                    {u.role}
                                  </span>
                                </td>

                                <td>
                                  {u.employment?.department || '—'}
                                </td>

                                <td>
                                  {u.manager?.name || '—'}
                                </td>

                                <td>
                                  <span
                                    className={`badge ${
                                      u.isActive
                                        ? 'badge--active'
                                        : 'badge--inactive'
                                    }`}
                                  >
                                    {u.isActive ? 'Active' : 'Deactivated'}
                                  </span>
                                </td>

                                <td>
                                  {u.employment?.joiningDate
                                    ? new Date(
                                        u.employment.joiningDate
                                      ).toLocaleDateString('en-IN')
                                    : u.createdAt
                                      ? new Date(
                                          u.createdAt
                                        ).toLocaleDateString('en-IN')
                                      : '—'}
                                </td>

                                <td>
                                  <div className="row-actions">
                                    {confirmId === getId(u) ? (
                                      <>
                                        <span className="row-actions__confirm">
                                          Delete user and their tasks?
                                        </span>

                                        <button
                                          type="button"
                                          className="btn btn--danger btn--sm"
                                          onClick={() => remove(u)}
                                        >
                                          Delete
                                        </button>

                                        <button
                                          type="button"
                                          className="btn btn--sm"
                                          onClick={() => setConfirmId(null)}
                                        >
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
                                          onClick={() => setConfirmId(getId(u))}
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

      {confirmingLogout && (
        <ConfirmLogoutModal
          onConfirm={logout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}

      {modal && (
        <UserModal
          user={modal.user}
          users={users}
          onClose={() => setModal(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  )
}
