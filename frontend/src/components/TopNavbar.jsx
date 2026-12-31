
import { useEffect, useState } from 'react'
import { Music2 } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import WaterGlasses from './WaterGlasses'
import '../styles/topnavbar.css'


function getGreeting(date) {
  const hour = date.getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export default function TopNavbar({ user, actions = null }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const name = user?.name || 'User'
  const firstName = name.split(' ')[0]

  const dayText = now.toLocaleDateString('en-IN', { weekday: 'long' })
  const dateText = now.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
  const timeText = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  })

  return (
    <header className="top-navbar">
      <div className="top-navbar__left">
        <h1 className="top-navbar__greeting">
          {getGreeting(now)}, {firstName} 👋
        </h1>

        <div className="top-navbar__datetime">
          <span>{dayText}</span>
          <span className="top-navbar__separator">•</span>
          <span>{dateText}</span>
          <span className="top-navbar__separator">•</span>
          <span className="top-navbar__live-time">{timeText}</span>
        </div>
      </div>

      <div className="top-navbar__right">
        {actions}

        <div className="top-navbar__controls">
          <div className="top-navbar__icons">
            <ThemeToggle inline />

            <button
              type="button"
              className="top-navbar__icon-button"
              aria-label="Music"
              title="Music"
            >
              <Music2 size={18} />
            </button>
          </div>

          <WaterGlasses />
        </div>
      </div>
    </header>
  )
}
