import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import StatCard from './components/StatCard'
import CompanyLogos from './components/CompanyLogos'
import AnnouncementFeed from './components/AnnouncementFeed'
import { companies } from './data/dashboardData'
import './App.css'

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  // Gate the dashboard behind login: no valid session -> go to the login page.
  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/dashboard', { withCredentials: true })
      .then((res) => {
        if (!cancelled) setData(res.data)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.response?.status === 401) {
          navigate('/login', { replace: true, state: { from: location.pathname } })
        } else {
          setError('Could not reach the server. Is the backend running?')
        }
      })
    return () => {
      cancelled = true
    }
  }, [navigate, location.pathname])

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

  if (error) return <div className="loading">{error}</div>
  if (!data) return <div className="loading">Loading dashboard…</div>

  const { user, stats } = data
  const firstName = user.name.split(' ')[0]
  const approved = stats.approved ?? 0
  const total = stats.total ?? stats.new + stats.inProgress + stats.completed + approved
  const donePct = total ? Math.round((stats.completed / total) * 100) : 0
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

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
        <Sidebar user={user} />

        <main className="content">
          <header className="content__header">
            <h1>
              {getGreeting()}, {firstName} 👋
            </h1>
            <p className="content__date">{today}</p>
          </header>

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
            <CompanyLogos user={user} />
          </section>
        </main>
      </div>
    </div>
  )
}

export default App
