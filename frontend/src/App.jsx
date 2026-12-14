import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import { homeFor } from './utils/roles'
import StatCard from './components/StatCard'
import CompanyLogos from './components/CompanyLogos'
import AnnouncementFeed from './components/AnnouncementFeed'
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

  // Loads everything from the backend. A 401 means "not signed in" -> go to the login page.
  // Called again after a task is added so every number on the page stays in step.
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
            navigate('/login', { replace: true, state: { from: location.pathname } })
          } else {
            setError('Could not reach the server. Is the backend running?')
          }
        }),
    [navigate, location.pathname]
  )

  useEffect(() => {
    load()
  }, [load])

  const companies = useMemo(() => rawCompanies.map(decorateCompany), [rawCompanies])

  // Lightweight heartbeat so the admin's attendance view knows this user is still here.
  useEffect(() => {
    const ping = () =>
      axios.get('/api/auth/me', { withCredentials: true }).catch((err) => {
        // Session expired or was revoked while the page was open.
        if (err.response?.status === 401) navigate('/login', { replace: true })
      })
    const timer = setInterval(ping, 2 * 60 * 1000)
    return () => clearInterval(timer)
  }, [navigate])

  // Admins never use the employee portal: send them straight to the admin panel.
  const role = data?.user?.role
  useEffect(() => {
    if (role === 'admin') navigate(homeFor(role), { replace: true })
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
        <Sidebar user={user} activeSection={activeSection} onSectionChange={setActiveSection} />

        <div className="panel-column">
          <TopNavbar user={user} />
          <main className="content">
            {activeSection === 'dashboard' && (
              <>
                <AnnouncementFeed />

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

                <section>
                  <h2 className="section-title">Active Brands</h2>
                  <CompanyLogos
                    user={user}
                    companies={companies}
                    tasks={tasks}
                    onTaskSaved={load}
                  />
                </section>
              </>
            )}

            {activeSection === 'attendance' && (
              <section>
                <h2 className="section-title">Attendance</h2>
                <p>View your attendance details and daily attendance records here.</p>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}

export default App
