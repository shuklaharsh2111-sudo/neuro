import { NavLink, Link } from 'react-router-dom'
import { Users, CalendarCheck, Building2, Megaphone, Wifi, ArrowLeft, LogOut } from 'lucide-react'

function initials(name = '') {
  return name.trim().split(/\s+/).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'A'
}

const NAV = [
  { to: '/admin', label: 'Users', icon: Users, end: true },
  { to: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/admin/online', label: 'Online', icon: Wifi },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
]

export default function AdminSidebar({ me, onLogout }) {
  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar__brand">
        <div className="sidebar__brand-icon">N</div>
        <div>
          <h2>NEURO</h2>
          <span>Admin</span>
        </div>
      </div>

      <nav className="admin-sidebar__nav" aria-label="Admin sections">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `admin-sidebar__link${isActive ? ' admin-sidebar__link--active' : ''}`
            }
          >
            <Icon size={17} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="admin-sidebar__bottom">
        <Link to="/" className="admin-sidebar__link">
          <ArrowLeft size={17} />
          <span>Back to dashboard</span>
        </Link>

        <div className="admin-sidebar__me">
          <div className="user-cell__avatar">{initials(me?.name)}</div>
          <div>
            <p className="user-cell__name">{me?.name}</p>
            <p className="user-cell__email">{me?.email}</p>
          </div>
        </div>

        <button type="button" className="admin-sidebar__link admin-sidebar__logout" onClick={onLogout}>
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}
