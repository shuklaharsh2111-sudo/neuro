import ThemeToggle from './ThemeToggle'
import '../styles/admintopbar.css'

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

// Top bar for the admin panel: greeting on the left,
// light/dark switch and the signed-in admin on the right.
export default function AdminTopbar({ me }) {
  const name = me?.name || 'Admin'
  const firstName = name.split(' ')[0]
  const initials = name
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="admin-topbar">
      <h1 className="admin-topbar__greeting">
        {getGreeting()}, {firstName} 👋
      </h1>

      <div className="admin-topbar__right">
        <ThemeToggle inline />
        <div className="admin-topbar__user" title={name}>
          <span className="admin-topbar__avatar">
            {me?.avatar ? <img src={me.avatar} alt="" /> : initials}
          </span>
          <span className="admin-topbar__name">{name}</span>
        </div>
      </div>
    </header>
  )
}
