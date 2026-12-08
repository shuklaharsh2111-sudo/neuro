
import { NavLink } from 'react-router-dom'
import {
  Users,
  CalendarCheck,
  BriefcaseBusiness,
  Activity,
  ArrowLeft,
  LogOut
} from 'lucide-react'

function initials(name = '') {
  return (
    name.trim()
      .split(/\s+/)
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'A'
  )
}

const NAV = [
  { id: 'users', label: 'Users', icon: Users },
  { id: 'brands', label: 'Brands', icon: BriefcaseBusiness },
  { id: 'active-brands', label: 'Active Brands', icon: Activity }
]

export default function AdminSidebar({
  me,
  activeSection,
  onSectionChange,
  onLogout
}) {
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
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`admin-sidebar__link${
              activeSection === id
                ? ' admin-sidebar__link--active'
                : ''
            }`}
            onClick={() => onSectionChange(id)}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}

        <NavLink
          to="/admin/attendance"
          className={({ isActive }) =>
            `admin-sidebar__link${
              isActive ? ' admin-sidebar__link--active' : ''
            }`
          }
        >
          <CalendarCheck size={17} />
          <span>Attendance</span>
        </NavLink>
      </nav>

      <div className="admin-sidebar__bottom">
        <NavLink to="/" className="admin-sidebar__link">
          <ArrowLeft size={17} />
          <span>Back to dashboard</span>
        </NavLink>

        <div className="admin-sidebar__me">
          <div className="user-cell__avatar">
            {initials(me?.name)}
          </div>

          <div>
            <p className="user-cell__name">{me?.name}</p>
            <p className="user-cell__email">{me?.email}</p>
          </div>
        </div>

        <button
          type="button"
          className="admin-sidebar__link admin-sidebar__logout"
          onClick={onLogout}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}
