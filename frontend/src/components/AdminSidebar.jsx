import { NavLink } from 'react-router-dom'
import {
  Building2,
  CalendarCheck,
  LogOut,
  Megaphone,
  Users,
  Wifi
} from 'lucide-react'
import '../styles/sidebar.css'

const NAV = [
  { to: '/admin', label: 'Users', icon: Users, end: true },
  { to: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/admin/online', label: 'Online', icon: Wifi },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone }
]

function getInitials(name = 'Admin') {
  return (
    name.trim().split(/\s+/).map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'A'
  )
}

export default function AdminSidebar({ me, onLogout }) {
  const name = me?.name || 'Administrator'
  const designation = me?.designation || me?.employment?.designation || 'Administrator'
  const department = me?.department || me?.employment?.department || 'Management'

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-icon">N</div>
        <div>
          <h2>NEURO</h2>
          <span>Admin Workspace</span>
        </div>
      </div>

      <div className="sidebar__profile">
        <div className="sidebar__avatar-wrap">
          {me?.avatar ? (
            <img className="sidebar__avatar" src={me.avatar} alt={name} />
          ) : (
            <div className="sidebar__avatar sidebar__avatar--initials">
              {getInitials(name)}
            </div>
          )}
        </div>

        <h2 className="sidebar__name">{name}</h2>
        <p className="sidebar__designation">{designation}</p>

        <div className="sidebar__department">
          <Building2 size={13} />
          <span>{department}</span>
        </div>
      </div>

      <div className="sidebar__divider" />

      <nav className="sidebar__nav" aria-label="Admin sections">
        <p className="sidebar__nav-label">ADMINISTRATION</p>

        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `sidebar__nav-item${isActive ? ' sidebar__nav-item--active' : ''}`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__spacer" />

      <div className="sidebar__bottom">
        <button type="button" className="sidebar__logout" onClick={onLogout}>
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        <p className="sidebar__footer">
          NEURO <span>·</span> Admin Workspace
        </p>
      </div>
    </aside>
  )
}
