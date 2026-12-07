import { useEffect, useState } from 'react'
import axios from 'axios'
import { CirclePlus, Loader, CircleCheck, TriangleAlert, Search, Bell, Settings } from 'lucide-react'
import Sidebar from './components/Sidebar'
import StatCard from './components/StatCard'
import CompanyLogos from './components/CompanyLogos'
import { currentUser, tasks, getTaskStats } from './data/dashboardData'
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

  if (!data) return <div className="loading">Loading dashboard…</div>

  const { user, stats } = data
  const firstName = user.name.split(' ')[0]
  const total = stats.total ?? stats.new + stats.inProgress + stats.completed
  const donePct = total ? Math.round((stats.completed / total) * 100) : 0
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const cards = [
    {
      label: 'New Tasks',
      value: stats.new,
      icon: CirclePlus,
      hint: 'Waiting to start',
    },
    {
      label: 'Work in Progress',
      value: stats.inProgress,
      icon: Loader,
      hint: 'Being worked on',
    },
    {
      label: 'Completed Tasks',
      value: stats.completed,
      icon: CircleCheck,
      hint: `${donePct}% of ${total} tasks`,
      hintTone: 'good',
    },
    {
      label: 'Overdue',
      value: stats.overdue,
      icon: TriangleAlert,
      hint: stats.overdue > 0 ? 'Past due date' : 'Nothing overdue',
      hintTone: stats.overdue > 0 ? 'bad' : 'good',
    },
  ]

  return (
    <div className="app-bg">
      <div className="app-window">
        <Sidebar user={user} />

        <main className="content">
          <div className="topbar">
            <p className="breadcrumb">
              Pages / <span>Dashboard</span>
            </p>
            <div className="topbar__actions">
              <div className="search">
                <Search size={15} />
                Type here…
              </div>
              <button type="button" className="icon-btn" aria-label="Notifications">
                <Bell size={18} />
              </button>
              <button type="button" className="icon-btn" aria-label="Settings">
                <Settings size={18} />
              </button>
            </div>
          </div>

          {offline && (
            <div className="banner">
              Backend not reachable, showing sample data. Start the backend and refresh.
            </div>
          )}

          <header className="content__header">
            <h1>
              {getGreeting()}, {firstName} 👋
            </h1>
            <p className="content__date">{today}</p>
          </header>

          <section>
            <h2 className="section-title">Total Overview</h2>
            <div className="stats-grid">
              {cards.map((card) => (
                <StatCard key={card.label} {...card} />
              ))}
            </div>
          </section>

          <section>
            <h2 className="section-title">Companies</h2>
            <CompanyLogos />
          </section>
        </main>
      </div>
    </div>
  )
}

export default App
