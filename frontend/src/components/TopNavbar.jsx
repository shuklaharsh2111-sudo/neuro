import { useEffect, useState } from 'react'
import ThemeToggle from './ThemeToggle'
import '../styles/topnavbar.css'

function getGreeting(date) {
  const hour = date.getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

// Common top navigation bar used by every panel (Admin, HR, Employee):
// greeting on the left; date, time, dark/light switch and the user on the right.
// `actions` is an optional spot for extra buttons (e.g. the holiday calendar) before the theme switch.
export default function TopNavbar({ user, actions = null }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const name = user?.name || 'User'
  const firstName = name.split(' ')[0]
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const dateText = now.toLocaleDateString('en-IN', {
    weekday: 'long',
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
      <h1 className="top-navbar__greeting">
        {getGreeting(now)}, {firstName} 👋
      </h1>

      <div className="top-navbar__right">
        <div className="top-navbar__clock">
          <span className="top-navbar__date">{dateText}</span>
          <span className="top-navbar__time">{timeText}</span>
        </div>
        {actions}
        <ThemeToggle inline />
        <div className="top-navbar__user" title={name}>
          <span className="top-navbar__avatar">
            {user?.avatar ? <img src={user.avatar} alt="" /> : initials}
          </span>
          <span className="top-navbar__name">{name}</span>
        </div>
      </div>
    </header>
  )
}
