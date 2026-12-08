import { NavLink } from 'react-router-dom'
import { Building2, LogOut } from 'lucide-react'
import '../styles/sidebar.css'

function getInitials(name = '') {
  return name.trim().split(/\s+/).map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'U'
}

// The shell shared by the Admin panel and the HR panel: same look, different menus.
export default function PanelSidebar({
  me,
  nav,
  workspace,
  sectionLabel,
  navLabel,
  fallbackTitle,
  onLogout
}) {
  const name = me?.name || fallbackTitle
  const designation = me?.designation || me?.employment?.designation || fallbackTitle
  const department = me?.department || me?.employment?.department || 'Management'

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-icon">N</div>
        <div>
          <h2>NEURO</h2>
          <span>{workspace}</span>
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

      <nav className="sidebar__nav" aria-label={navLabel}>
        <p className="sidebar__nav-label">{sectionLabel}</p>

        {nav.map(({ to, label, icon: Icon, end }) => (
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
          NEURO <span>·</span> {workspace}
        </p>
      </div>
    </aside>
  )
}
