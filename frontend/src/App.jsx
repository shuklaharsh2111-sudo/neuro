import { useEffect, useState } from 'react'
import axios from 'axios'
import { CirclePlus, Loader, CircleCheck, TriangleAlert } from 'lucide-react'
import Sidebar from './components/Sidebar'
import StatCard from './components/StatCard'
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
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const cards = [
    { label: 'New Tasks', value: stats.new, icon: CirclePlus, tone: 'blue' },
    { label: 'Work in Progress', value: stats.inProgress, icon: Loader, tone: 'amber' },
    { label: 'Completed Tasks', value: stats.completed, icon: CircleCheck, tone: 'green' },
    { label: 'Overdue', value: stats.overdue, icon: TriangleAlert, tone: 'red' },
  ]

  return (
    <div className="layout">
      <Sidebar user={user} />

      <main className="content">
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
      </main>
    </div>
  )
}

export default App
