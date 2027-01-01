import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import CommonDashboard from './components/CommonDashboard'
import MyTasks from './components/MyTasks'
import TeamPanel from './components/TeamPanel'
import Playbook from './components/Playbook'
import Meetings from './components/meetings/Meetings'
import MyAttendance from './pages/MyAttendance'
import { decorateCompany } from './data/dashboardData'
import './App.css'
import './styles/dark.generated.css'
import TopNavbar from './components/TopNavbar'
import './styles/theme.css'
import TaskBoard from './components/TaskBoard'
import ClientServicingDashboard from './components/client-servicing/ClientServicingDashboard'
import { homeFor, isManager, isClientServicingDept } from './utils/roles'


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
    try {
      const [companyResult, taskResult] = await Promise.all([
        axios.get('/api/companies', { withCredentials: true }),
        axios.get('/api/tasks', { withCredentials: true }),
      ])

      const companyData = companyResult.data
      const taskData = taskResult.data

      setRawCompanies(
        (Array.isArray(companyData) ? companyData : companyData?.companies || [])
          .map(decorateCompany)
      )

      setTasks(
        Array.isArray(taskData) ? taskData : taskData?.tasks || []
      )
    } catch (error) {
      console.error('Dashboard data fetch failed:', error)
    }
  }, [])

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
              isClientServicingDept(user.department) ? (
                <ClientServicingDashboard
                  me={user}
                  companies={companies}
                  tasks={tasks}
                  onTaskSaved={load}
                />
              ) : (
                <CommonDashboard me={user} />
              )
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

            {activeSection === 'meetings' && <Meetings companies={companies} />}

            {activeSection === 'attendance' && <MyAttendance />}

            {activeSection === 'playbook' && <Playbook companies={companies} tasks={tasks} />}
          </main>
        </div>
      </div>
    </div>
  )
}

export default App