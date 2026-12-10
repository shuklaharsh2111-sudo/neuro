import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Building2, LogOut, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react'
import SettingsModal from './SettingsModal'
import '../styles/sidebar.css'

const COLLAPSE_KEY = 'neuro-sidebar-collapsed'

function readCollapsed() {
  try {
    const saved = localStorage.getItem(COLLAPSE_KEY)
    if (saved === '1' || saved === '0') return saved === '1'
  } catch { /* storage blocked */ }
  return typeof window !== 'undefined' && window.innerWidth < 900
}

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
  onLogout,
  onMeChange,
  showSettings = true
}) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const toggle = () => {
    setCollapsed(prev => {
      const next = !prev
      try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0') } catch { /* ignore */ }
      return next
    })
  }

  const name = me?.name || fallbackTitle
  const designation = me?.designation || me?.employment?.designation || fallbackTitle
  const department = me?.department || me?.employment?.department || 'Management'

  return (
    <aside className={`sidebar sidebar--panel${collapsed ? ' sidebar--collapsed' : ''}`}>
      <div className="sidebar__brand">
        <div className="sidebar__brand-icon">N</div>
        <div>
          <h2>NEURO</h2>
          <span>{workspace}</span>
        </div>

        <button
          type="button"
          className="sidebar__toggle"
          onClick={toggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      <div className="sidebar__profile">
        <div className="sidebar__avatar-wrap" title={collapsed ? name : undefined}>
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
            title={collapsed ? label : undefined}
            aria-label={label}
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
        {showSettings && (
          <button
            type="button"
            className="sidebar__settings"
            onClick={() => setSettingsOpen(true)}
            title={collapsed ? 'Settings' : undefined}
            aria-label="Settings"
          >
            <Settings size={17} />
            <span>Settings</span>
          </button>
        )}

        <button type="button" className="sidebar__logout" onClick={onLogout} title={collapsed ? 'Logout' : undefined} aria-label="Logout">
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        <p className="sidebar__footer">
          NEURO <span>·</span> {workspace}
        </p>
      </div>

      {showSettings && settingsOpen && (
        <SettingsModal
          me={me}
          onClose={() => setSettingsOpen(false)}
          onAvatarChange={avatar => onMeChange?.({ avatar })}
        />
      )}
    </aside>
  )
}
