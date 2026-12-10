import { Briefcase, CalendarCheck, LayoutDashboard, ListChecks, Users } from 'lucide-react'
import PanelSidebar from '../PanelSidebar'

const NAV = [
  { to: '/hr', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/hr/employees', label: 'Employees', icon: Users },
  { to: '/hr/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/hr/recruitment', label: 'Recruitment', icon: Briefcase },
  { to: '/hr/base-skills', label: 'Base Skills', icon: ListChecks }
]

export default function HrSidebar({ me, onLogout, onMeChange }) {
  return (
    <PanelSidebar
      me={me}
      nav={NAV}
      workspace="HR Workspace"
      sectionLabel="HUMAN RESOURCES"
      navLabel="HR sections"
      fallbackTitle="HR Manager"
      onLogout={onLogout}
      onMeChange={onMeChange}
    />
  )
}
