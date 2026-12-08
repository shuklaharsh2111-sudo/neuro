
import { LogOut, Building2, Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import ConfirmLogoutModal from './ConfirmLogoutModal'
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

  const navigate = useNavigate()
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const isAdmin = user.role === 'admin'

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, { withCredentials: true })
    } catch {
      // ignore - still send the user to the login page
    }
    localStorage.removeItem('user')
    navigate('/login')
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

      {isAdmin && (
        <Link to="/admin" className="sidebar__admin-link">
          <ShieldCheck size={16} />
          <span>Admin Panel</span>
        </Link>
      )}

      <div className="sidebar__spacer" />

      <div className="sidebar__bottom">

        <button
          type="button"
          className="sidebar__logout"
          onClick={() => setConfirmingLogout(true)}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        <p className="sidebar__footer">
          NEURO <span>·</span> Employee Workspace
        </p>

      </div>


      {confirmingLogout && (
        <ConfirmLogoutModal
          onConfirm={handleLogout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}
    </aside>
  )
}
