import { useEffect, useState } from 'react'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import StatCard from './components/StatCard'
import CompanyLogos from './components/CompanyLogos'
import AnnouncementFeed from './components/AnnouncementFeed'
import { currentUser, tasks, companies, getTaskStats } from './data/dashboardData'
import './App.css'

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

// Used only when the backend is not reachable.
const fallback = { user: currentUser, stats: getTaskStats(tasks) }

function App() {
  const [data, setData] = useState(null)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    axios
      .get('/api/dashboard', { withCredentials: true })
      .then((res) => setData(res.data))
      .catch(() => {
        setOffline(true)
        setData(fallback)
      })
  }, [])

  // Lightweight heartbeat so the admin's attendance view knows this user is still here.
  useEffect(() => {
    const ping = () => axios.get('/api/auth/me', { withCredentials: true }).catch(() => {})
    const timer = setInterval(ping, 2 * 60 * 1000)
    return () => clearInterval(timer)
  }, [])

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
