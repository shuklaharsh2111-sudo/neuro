import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Login from './pages/Login.jsx'
import AdminLayout from './pages/AdminLayout.jsx'
import AdminPanel from './pages/AdminPanel.jsx'
import AttendancePage from './pages/AttendancePage.jsx'
import AdminCompanies from './pages/AdminCompanies.jsx'
import AdminAnnouncements from './pages/AdminAnnouncements.jsx'
import AdminOnline from './pages/AdminOnline.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminPanel />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="online" element={<AdminOnline />} />
          <Route path="companies" element={<AdminCompanies />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
