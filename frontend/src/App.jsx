
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import { homeFor, isBrandRestricted, isManager } from './utils/roles'
import TaskBoard from './components/TaskBoard'
import MyTasks from './components/MyTasks'
import TeamPanel from './components/TeamPanel'
import StatCard from './components/StatCard'
import CompanyLogos from './components/CompanyLogos'
import AnnouncementFeed from './components/AnnouncementFeed'
import MyAttendance from './pages/MyAttendance'
import { decorateCompany } from './data/dashboardData'
import './App.css'
import './styles/dark.generated.css'
import TopNavbar from './components/TopNavbar'
import './styles/theme.css'

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [data, setData] = useState(null)
  const [tasks, setTasks] = useState([])
  const [rawCompanies, setRawCompanies] = useState([])
  const [error, setError] = useState('')
  const [activeSection, setActiveSection] = useState('dashboard')

  const load = useCallback(
    () =>
      Promise.all([
        axios.get('/api/dashboard', { withCredentials: true }),
        axios.get('/api/tasks', { withCredentials: true }),
        axios.get('/api/companies', { withCredentials: true }),
      ])
        .then(([dash, taskRes, companyRes]) => {
          setData(dash.data)
          setTasks(taskRes.data)
          setRawCompanies(companyRes.data)
          setError('')
        })
        .catch((err) => {
          if (err.response?.status === 401) {
            navigate('/login', {
              replace: true,
              state: { from: location.pathname },
            })
          } else {
            setError('Could not reach the server. Is the backend running?')
          }
        }),
    [navigate, location.pathname]
  )

  useEffect(() => {
    load()
  }, [load])

  const companies = useMemo(
    () => rawCompanies.map(decorateCompany),
    [rawCompanies]
  )

  const role = data?.user?.role

  useEffect(() => {
    if (role === 'admin') {
      navigate(homeFor(role), { replace: true })
    }
  }, [role, navigate])

  if (role === 'admin') return null
  if (error) return <div className="loading">{error}</div>
  if (!data) return <div className="loading">Loading dashboard…</div>

  const { user, stats } = data
  const approved = stats.approved ?? 0
  const total = stats.total ?? stats.new + stats.inProgress + stats.completed + approved
  const donePct = total ? Math.round((stats.completed / total) * 100) : 0

  const cards = [
    {
      label: 'Active Brands',
      value: companies.length,
      hint: 'Companies on board',
    },
    {
      label: 'New',
      value: stats.new,
      hint: 'Waiting to start',
    },
    {
      label: 'Work in Progress',
      value: stats.inProgress,
      hint: 'Being worked on',
    },
    {
      label: 'Completed',
      value: stats.completed,
      hint: `${donePct}% of ${total} tasks`,
      hintTone: 'good',
    },
    {
      label: 'Approved',
      value: approved,
      hint: 'Signed off',
      hintTone: 'good',
    },
    {
      label: 'Overdue',
      value: stats.overdue,
      hint: stats.overdue > 0 ? 'Past due date' : 'Nothing overdue',
      hintTone: stats.overdue > 0 ? 'bad' : 'good',
    },
  ]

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
            {activeSection === 'dashboard' && (isBrandRestricted(user) || isManager(user)) && (
              <TaskBoard user={user} companies={companies} tasks={tasks} onTaskSaved={load} />
            )}

            {activeSection === 'dashboard' && !isBrandRestricted(user) && !isManager(user) && (
              <>
                <section className="brands-top">
                  <h2 className="section-title">Brands</h2>
                  <CompanyLogos
                    user={user}
                    companies={companies}
                    tasks={tasks}
                    onTaskSaved={load}
                  />
                </section>

                <div className="dashboard-divider" />

                <section>
                  <h2 className="section-title">Total Task Overview</h2>
                  <div className="stats-grid">
                    {cards.map((card) => (
                      <StatCard key={card.label} {...card} />
                    ))}
                  </div>
                </section>

                <div className="dashboard-divider" />

                <AnnouncementFeed />
              </>
            )}

            {activeSection === 'my-tasks' && (
              <MyTasks user={user} companies={companies} tasks={tasks} onTaskSaved={load} />
            )}

            {activeSection === 'team' && isManager(user) && <TeamPanel user={user} companies={companies} onTaskSaved={load} />}

            {activeSection === 'attendance' && <MyAttendance />}
          </main>
        </div>
      </div>
    </div>
  )
}

export default App