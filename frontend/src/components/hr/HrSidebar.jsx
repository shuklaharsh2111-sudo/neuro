import { LayoutDashboard, Users } from 'lucide-react'
import PanelSidebar from '../PanelSidebar'

const NAV = [
  { to: '/hr', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/hr/employees', label: 'Employees', icon: Users }
]

export default function HrSidebar({ me, onLogout }) {
  return (
    <PanelSidebar
      me={me}
      nav={NAV}
      workspace="HR Workspace"
      sectionLabel="HUMAN RESOURCES"
      navLabel="HR sections"
      fallbackTitle="HR Manager"
      onLogout={onLogout}
    />
  )
}
