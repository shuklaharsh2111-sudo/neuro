import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import HrSidebar from '../../components/hr/HrSidebar'
import ConfirmLogoutModal from '../../components/ConfirmLogoutModal'
import UserModal from '../../components/UserModal'
import useHrUsers from '../../hooks/useHrUsers'
import { HR_PANEL_ROLES, homeFor } from '../../utils/roles'
import '../../styles/admin.css'
import '../../styles/adminshell.css'
import '../../styles/adminusers.css'
import '../../styles/hr.css'
import '../../styles/dark.generated.css'
import TopNavbar from '../../components/TopNavbar'
import '../../styles/theme.css'

// Shell for every /hr page: checks the session once, then shows the HR sidebar.
// Employee data and the onboard/edit modal live here so both pages share them.
export default function HrLayout() {
  const navigate = useNavigate()
  const location = useLocation()

  const [me, setMe] = useState(null)
  const [bootError, setBootError] = useState('')
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [adding, setAdding] = useState(false)
  const [editUser, setEditUser] = useState(null)

  const { users, loading, error, notice, setError, clearNotes, onSaved, requestAccountAction } = useHrUsers(Boolean(me))

  useEffect(() => {
    let cancelled = false

    axios
      .get('/api/auth/me', { withCredentials: true })
      .then(({ data }) => {
        if (cancelled) return

        if (!HR_PANEL_ROLES.includes(data.role)) {
          navigate(homeFor(data.role), { replace: true })
        } else {
          setMe(data)
        }
      })
      .catch(err => {
        if (cancelled) return

        if (err.response?.status === 401) {
          navigate('/login', { replace: true, state: { from: location.pathname } })
        } else {
          setBootError('Could not reach the server. Is the backend running?')
        }
      })

    return () => {
      cancelled = true
    }
    // Check the session once per visit to the panel, not on every page change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate])

  const logout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, { withCredentials: true })
    } finally {
      localStorage.removeItem('user')
      navigate('/login', { replace: true })
    }
  }

  const openAdd = () => {
    clearNotes()
    setAdding(true)
  }

  const openEdit = user => {
    clearNotes()
    // Mirrors the server rule: only an admin may change an admin account.
    if (user.role === 'admin' && me?.role !== 'admin') {
      setError('Admin accounts can only be edited by an administrator.')
      return
    }
    setEditUser(user)
  }

  if (bootError) return <div className="admin-loading">{bootError}</div>
  if (!me) return <div className="admin-loading">Loading HR panel…</div>

  return (
    <div className="app-bg">
      <div className="app-window admin-shell">
        <HrSidebar
          me={me}
          onLogout={() => setConfirmingLogout(true)}
          onMeChange={patch => setMe(prev => ({ ...prev, ...patch }))}
        />

        <div className="panel-column">
          <TopNavbar user={me} />
          <main className="content admin-content">
            <Outlet context={{ me, users, loading, error, notice, openAdd, openEdit, requestAccountAction }} />
          </main>
        </div>
      </div>

      {confirmingLogout && (
        <ConfirmLogoutModal
          onConfirm={logout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}

      {editUser && (
        <UserModal
          key={editUser.id}
          user={editUser}
          users={users}
          onClose={() => setEditUser(null)}
          onSaved={async saved => {
            setEditUser(null)
            await onSaved(saved, true)
          }}
        />
      )}

      {adding && (
        <UserModal
          key="new"
          user={null}
          users={users}
          onClose={() => setAdding(false)}
          onSaved={async saved => {
            setAdding(false)
            await onSaved(saved, false)
          }}
        />
      )}
    </div>
  )
}
