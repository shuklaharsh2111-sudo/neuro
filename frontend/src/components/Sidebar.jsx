
import {
  BriefcaseBusiness,
  LogOut,
  Building2,
  ShieldCheck,
  Users,
  Activity,
  Settings,
  LayoutDashboard,
  CalendarDays,
  ListChecks,
  ClipboardList,
  BookOpen, Video
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import ConfirmLogoutModal from './ConfirmLogoutModal'
import SettingsModal from './SettingsModal'
import '../styles/sidebar.css'
import { homeFor, isBrandRestricted, isManager } from '../utils/roles'

function getInitials(name = 'Employee') {
  return name.trim().split(/\s+/).map(n => n[0]).slice(0, 2).join('').toUpperCase()
}

export default function Sidebar({ user = {}, isAdmin = false, activeSection = 'dashboard', onSectionChange }) {
  const manager = user.manager || {}
  const name = user.name || 'Employee'
  const designation = user.designation || user.role || (isAdmin ? 'Administrator' : 'Social Media Manager')
  const department = user.department || 'Management'
  const managerName = manager.name || 'Not Assigned'
  const navigate = useNavigate()
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [avatarOverride, setAvatarOverride] = useState(null)
  const avatar = avatarOverride ?? user.avatar

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout', {}, { withCredentials: true })
    } catch {
      // Still send the user to the login page.
    }
    localStorage.removeItem('user')
    navigate('/login', { replace: true })
  }

  const adminItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'users', label: 'Workforce', icon: Users },
    { id: 'brands', label: 'Brands', icon: Building2 },
    { id: 'active-brands', label: 'Active Brands', icon: Activity },
  ]

const isClientServicing =
  String(user?.department || '').trim().toLowerCase() === 'client servicing'

const employeeItems = isClientServicing
  ? [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'my-tasks', label: 'My Tasks', icon: ClipboardList },
      { id: 'task-management', label: 'Tasks Management', icon: ListChecks },
      { id: 'meetings', label: 'Meetings', icon: Video },
      { id: 'playbook', label: 'Playbook', icon: BookOpen },
      { id: 'report', label: 'Report', icon: Activity },
      { id: 'attendance', label: 'HR', icon: CalendarDays },
    ]
  : [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'task-management', label: 'Task Management', icon: ListChecks },
      { id: 'my-tasks', label: 'My Tasks', icon: ClipboardList },
      ...(isManager(user)
        ? [{ id: 'team', label: 'My Team', icon: Users }]
        : []),
      { id: 'meetings', label: 'Meetings', icon: Video },
      { id: 'attendance', label: 'HR', icon: CalendarDays },
      { id: 'playbook', label: 'Playbook', icon: BookOpen },
    ]

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-icon">N</div>
        <div>
          <h2>NEURO</h2>
          <span>{isAdmin ? 'Admin Workspace' : 'Employee Portal'}</span>
        </div>
      </div>

      <div className="sidebar__profile">
        <div className="sidebar__avatar-wrap">
          {avatar ? (
            <img className="sidebar__avatar" src={avatar} alt={name} />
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

      {isAdmin ? (
        <nav className="sidebar__nav">
          <p className="sidebar__nav-label">ADMINISTRATION</p>
          {adminItems.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar__nav-item ${activeSection === item.id ? 'sidebar__nav-item--active' : ''}`}
                onClick={() => onSectionChange?.(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      ) : (
        <>
          <div className="sidebar__manager">
            <p className="sidebar__manager-label">REPORTING TO</p>
            <h3 className="sidebar__manager-name">{managerName}</h3>
          </div>

          <nav className="sidebar__nav">
            <p className="sidebar__nav-label">WORKSPACE</p>
            {employeeItems.map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sidebar__nav-item ${activeSection === item.id ? 'sidebar__nav-item--active' : ''}`}
                  onClick={() => onSectionChange?.(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>

          {user.role === 'admin' && (
            <button
              type="button"
              className="sidebar__admin-link"
              onClick={() => navigate('/admin')}
            >
              <ShieldCheck size={16} />
              <span>Admin Panel</span>
            </button>
          )}
        </>
      )}

      <div className="sidebar__spacer" />

      <div className="sidebar__bottom">
        <button type="button" className="sidebar__settings" onClick={() => setSettingsOpen(true)}>
          <Settings size={17} />
          <span>Settings</span>
        </button>

        <button
          type="button"
          className="sidebar__logout"
          onClick={() => setConfirmingLogout(true)}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        <p className="sidebar__footer">
          NEURO <span>·</span> {isAdmin ? 'Admin Workspace' : 'Employee Workspace'}
        </p>
      </div>

      {settingsOpen && (
        <SettingsModal
          me={{ ...user, avatar }}
          onClose={() => setSettingsOpen(false)}
          onAvatarChange={setAvatarOverride}
        />
      )}

      {confirmingLogout && (
        <ConfirmLogoutModal
          onConfirm={handleLogout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}
    </aside>
  )
}
