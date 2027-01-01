import Meetings from './components/meetings/Meetings'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import './theme'
import App from './App.jsx'
import Login from './pages/Login.jsx'
import AdminLayout from './pages/AdminLayout.jsx'
import AdminPanel from './pages/AdminPanel.jsx'
import AttendancePage from './pages/AttendancePage.jsx'
import AdminCompanies from './pages/AdminCompanies.jsx'
import AdminAnnouncements from './pages/AdminAnnouncements.jsx'
import HrLayout from './pages/hr/HrLayout.jsx'
import HrDashboard from './pages/hr/HrDashboard.jsx'
import HrEmployees from './pages/hr/HrEmployees.jsx'
import HrRecruitment from './pages/hr/HrRecruitment.jsx'
import HrBaseSkills from './pages/hr/HrBaseSkills.jsx'
import SuperAdminPanel from './pages/SuperAdminPanel.jsx'
import HrWorkforcePerformance from './pages/hr/HrWorkforcePerformance'
import AdminWorkforce from './pages/AdminWorkforce.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminPanel />} />
          <Route path="workforce" element={<AdminWorkforce />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="online" element={<Navigate to="/admin/attendance" replace />} />
          <Route path="companies" element={<AdminCompanies />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
          <Route path="meetings" element={<Meetings reviewer />} />
        </Route>
        <Route path="/superadmin/*" element={<SuperAdminPanel />} />
        <Route path="/hr" element={<HrLayout />}>
          <Route index element={<HrDashboard />} />
          <Route path="employees" element={<HrEmployees />} />
          <Route path="attendance" element={<AttendancePage base="/api/hr/attendance" />} />
          <Route path="recruitment" element={<HrRecruitment />} />
          <Route path="base-skills" element={<HrBaseSkills />} />
          <Route path="performance" element={<HrWorkforcePerformance />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
