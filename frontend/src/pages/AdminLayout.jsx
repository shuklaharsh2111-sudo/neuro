
import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import AdminSidebar from '../components/AdminSidebar'
import AdminTopbar from '../components/AdminTopbar'
import ConfirmLogoutModal from '../components/ConfirmLogoutModal'
import { homeFor } from '../utils/roles'
import '../styles/admin.css'
import '../styles/adminshell.css'
import '../styles/admintopbar.css'
import '../styles/dark.generated.css'
import '../styles/theme.css'

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()

  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const [confirmingLogout, setConfirmingLogout] = useState(false)

  useEffect(() => {
    let cancelled = false

    axios
      .get('/api/auth/me', { withCredentials: true })
      .then(({ data }) => {
        if (cancelled) return

        if (data.role !== 'admin') {
          navigate(homeFor(data.role), { replace: true })
        } else {
          setMe(data)
        }
      })
      .catch(err => {
        if (cancelled) return

        if (err.response?.status === 401) {
          navigate('/login', {
            replace: true,
            state: { from: location.pathname }
          })
        } else {
          setError('Could not reach the server. Is the backend running?')
        }
      })

    return () => {
      cancelled = true
    }
  }, [navigate, location.pathname])

  const logout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, { withCredentials: true })
    } finally {
      localStorage.removeItem('user')
      navigate('/login', { replace: true })
    }
  }

  if (error) {
    return <div className="admin-loading">{error}</div>
  }

  if (!me) {
    return <div className="admin-loading">Loading admin panel…</div>
  }

  return (
    <div className="app-bg">
      <div className="app-window admin-shell">
        <AdminSidebar
          me={me}
          onLogout={() => setConfirmingLogout(true)}
          onMeChange={patch => setMe(prev => ({ ...prev, ...patch }))}
        />

        <div className="admin-column">
          <AdminTopbar me={me} />
          <main className="content admin-content">
            <Outlet context={{ me }} />
          </main>
        </div>
      </div>

      {confirmingLogout && (
        <ConfirmLogoutModal
          onConfirm={logout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}
    </div>
  )
}
