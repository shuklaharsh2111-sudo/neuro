import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Building2,
  Megaphone, Video
} from 'lucide-react'
import PanelSidebar from './PanelSidebar'

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/workforce', label: 'Workforce', icon: Users },
  { to: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/admin/companies', label: 'Brands', icon: Building2 },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin/meetings', label: 'Meetings', icon: Video }
]

export default function AdminSidebar({ me, onLogout, onMeChange }) {
  return (
    <PanelSidebar
      me={me}
      nav={NAV}
      workspace="Admin Workspace"
      sectionLabel="ADMINISTRATION"
      navLabel="Admin sections"
      fallbackTitle="Administrator"
      onLogout={onLogout}
      onMeChange={onMeChange}
    />
  )
}