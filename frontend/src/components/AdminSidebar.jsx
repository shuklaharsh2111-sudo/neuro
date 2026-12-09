import {
  Building2,
  CalendarCheck,
  Megaphone,
  Users,
  Wifi
} from 'lucide-react'
import PanelSidebar from './PanelSidebar'

// HR has its own panel (/hr), so it is not listed here.
const NAV = [
  { to: '/admin', label: 'Workforce', icon: Users, end: true },
  { to: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/admin/online', label: 'Online', icon: Wifi },
  { to: '/admin/companies', label: 'Brands', icon: Building2 },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone }
]

export default function AdminSidebar({ me, onLogout }) {
  return (
    <PanelSidebar
      me={me}
      nav={NAV}
      workspace="Admin Workspace"
      sectionLabel="ADMINISTRATION"
      navLabel="Admin sections"
      fallbackTitle="Administrator"
      onLogout={onLogout}
    />
  )
}
