import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import { homeFor, isManager } from './utils/roles'
import CommonDashboard from './components/CommonDashboard'
import MyTasks from './components/MyTasks'
import TeamPanel from './components/TeamPanel'
import MyAttendance from './pages/MyAttendance'
import { decorateCompany } from './data/dashboardData'
import './App.css'
import './styles/dark.generated.css'
import TopNavbar from './components/TopNavbar'
import './styles/theme.css'
import TaskBoard from './components/TaskBoard'


function App() {
  const navigate = useNavigate()
  const location = useLocation()

  const [user, setUser] = useState(null)
  const [tasks, setTasks] = useState([])
  const [rawCompanies, setRawCompanies] = useState([])
  const [error, setError] = useState('')
  const [authLoading, setAuthLoading] = useState(true)
  const [activeSection, setActiveSection] = useState('dashboard')

  useEffect(() => {
    let cancelled = false

    axios
      .get('/api/auth/me', { withCredentials: true })
      .then(({ data }) => {
        if (cancelled) return

        const currentUser = data?.user || data

        if (['admin', 'hr', 'superadmin'].includes(currentUser?.role)) {
          navigate(homeFor(currentUser.role), { replace: true })
          return
        }

        setUser(currentUser)
      })
      .catch((err) => {
        if (cancelled) return

        if (err.response?.status === 401) {
          navigate('/login', {
            replace: true,
            state: { from: location.pathname },
          })
        } else {
          setError('Could not reach the server. Is the backend running?')
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [navigate, location.pathname])

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      axios.get('/api/tasks', { withCredentials: true }),
      axios.get('/api/companies', { withCredentials: true }),
    ])

    const unauthorized = results.some(
      (result) =>
        result.status === 'rejected' &&
        result.reason?.response?.status === 401
    )

    if (unauthorized) {
      navigate('/login', {
        replace: true,
        state: { from: location.pathname },
      })
      return
    }

    const [taskResult, companyResult] = results

    if (taskResult.status === 'fulfilled') {
      const response = taskResult.value.data
      setTasks(
        Array.isArray(response) ? response : response?.tasks || []
      )
    }

    if (companyResult.status === 'fulfilled') {
      const response = companyResult.value.data
      setRawCompanies(
        Array.isArray(response) ? response : response?.companies || []
      )
    }
  }, [navigate, location.pathname])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const companies = useMemo(
    () => rawCompanies.map(decorateCompany),
    [rawCompanies]
  )

  if (authLoading) {
    return <div className="loading">Loading dashboard…</div>
  }

  if (error) {
    return <div className="loading">{error}</div>
  }

  if (!user) return null

  return (
    <div className="app-bg">
      <div className="app-window">
        <Sidebar
          user={user}
          activeSection={activeSection}
          onSectionChange={setActiveSection}
        />

        <div className="panel-column">
          <TopNavbar user={user} />

          <main className="content">
            {activeSection === 'dashboard' && (
              <CommonDashboard me={user} />
            )}

            {activeSection === 'task-management' && (
              <TaskBoard
                user={user}
                companies={companies}
                tasks={tasks}
                onTaskSaved={load}
              />
            )}

            {activeSection === 'my-tasks' && (
              <MyTasks
                user={user}
                companies={companies}
                tasks={tasks}
                onTaskSaved={load}
              />
            )}

            {activeSection === 'team' && isManager(user) && (
              <TeamPanel
                user={user}
                companies={companies}
                onTaskSaved={load}
              />
            )}

            {activeSection === 'attendance' && <MyAttendance />}

            {activeSection === 'playbook' && <h1>Playbook</h1>}
          </main>
        </div>
      </div>
    </div>
  )
}

export default App