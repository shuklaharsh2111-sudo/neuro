
import { LogOut, Building2, Mail } from 'lucide-react'
import '../styles/sidebar.css'

function getInitials(name = 'Employee') {
  return name
    .trim()
    .split(/\s+/)
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export default function Sidebar({ user = {} }) {
  const manager = user.manager || {}

  const name = user.name || 'Employee'
  const designation = user.designation || user.role || 'Social Media Manager'
  const department = user.department || 'Management'
  const managerName = manager.name || 'Not Assigned'
  const managerEmail = manager.email || 'yourmanager@gmail.com'

  const handleLogout = () => {
    localStorage.removeItem('user')
    window.location.href = '/login'
  }

  return (
    <aside className="sidebar">

      <div className="sidebar__brand">
        <div className="sidebar__brand-icon">N</div>

        <div>
          <h2>NEURO</h2>
          <span>Employee Portal</span>
        </div>
      </div>

      <div className="sidebar__profile">

        <div className="sidebar__avatar-wrap">
          {user.avatar ? (
            <img
              className="sidebar__avatar"
              src={user.avatar}
              alt={name}
            />
          ) : (
            <div className="sidebar__avatar sidebar__avatar--initials">
              {getInitials(name)}
            </div>
          )}
        </div>

        <h2 className="sidebar__name">{name}</h2>

        <p className="sidebar__designation">
          {designation}
        </p>

        <div className="sidebar__department">
          <Building2 size={13} />
          <span>{department}</span>
        </div>

      </div>

      <div className="sidebar__divider" />

      <div className="sidebar__manager">

        <p className="sidebar__manager-label">
          REPORTING TO
        </p>

        <div className="sidebar__manager-info">
          <h3 className="sidebar__manager-name">
            {managerName}
          </h3>

          <a
            href={`mailto:${managerEmail}`}
            className="sidebar__manager-email"
            title={`Email ${managerName}`}
          >
            <Mail size={13} />
          </a>
        </div>

        <p className="sidebar__manager-designation">
          Reporting Manager
        </p>

      </div>

      <div className="sidebar__spacer" />

      <div className="sidebar__bottom">

        <button
          type="button"
          className="sidebar__logout"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        <p className="sidebar__footer">
          NEURO <span>·</span> Employee Workspace
        </p>

      </div>

    </aside>
  )
}
