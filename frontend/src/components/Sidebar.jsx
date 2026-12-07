import { LayoutDashboard, ListTodo, Users, Settings, LogOut } from 'lucide-react'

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
      <div className="sidebar__profile">
        {user.avatar ? (
          <img className="avatar" src={user.avatar} alt={user.name} />
        ) : (
          <div className="avatar avatar--initials" aria-label={user.name}>
            {getInitials(user.name)}
          </div>
        )}
        <h3 className="sidebar__name">{user.name}</h3>
        <div className="sidebar__manager">
          <span className="sidebar__manager-label">{user.manager.role}</span>
          <span className="sidebar__manager-name">{user.manager.name}</span>
        </div>
      </div>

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

      <button type="button" className="nav-link sidebar__logout">
        <LogOut size={18} />
        Logout
      </button>
    </aside>
  )
}
