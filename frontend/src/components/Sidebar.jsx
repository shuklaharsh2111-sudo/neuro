import { LayoutDashboard, ListTodo, Users, Settings, LogOut, Brain } from 'lucide-react'

const navItems = [
  { label: 'Dashboard', icon: LayoutDashboard, active: true },
  { label: 'My Tasks', icon: ListTodo },
  { label: 'Team', icon: Users },
  { label: 'Settings', icon: Settings },
]

function getInitials(name) {
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export default function Sidebar({ user }) {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__brand-mark">
          <Brain size={18} />
        </span>
        Neuro
      </div>

      <p className="sidebar__section">Pages</p>
      <nav className="sidebar__nav">
        {navItems.map(({ label, icon: Icon, active }) => (
          <a
            key={label}
            href="#"
            className={`nav-link${active ? ' nav-link--active' : ''}`}
            onClick={(e) => e.preventDefault()}
          >
            <Icon size={18} />
            {label}
          </a>
        ))}
      </nav>

      <div className="sidebar__spacer" />

      <div className="sidebar__profile">
        {user.avatar ? (
          <img className="avatar" src={user.avatar} alt={user.name} />
        ) : (
          <div className="avatar avatar--initials" aria-label={user.name}>
            {getInitials(user.name)}
          </div>
        )}
        <div>
          <p className="sidebar__name">{user.name}</p>
          <p className="sidebar__manager">
            {user.manager.role}: {user.manager.name}
          </p>
        </div>
      </div>

      <button type="button" className="nav-link sidebar__logout">
        <LogOut size={18} />
        Logout
      </button>
    </aside>
  )
}
