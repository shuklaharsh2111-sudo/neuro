import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Login from './pages/Login.jsx'
<<<<<<< HEAD
import AdminLayout from './pages/AdminLayout.jsx'
import AdminPanel from './pages/AdminPanel.jsx'
import AttendancePage from './pages/AttendancePage.jsx'
=======
import AdminPanel from './pages/AdminPanel.jsx'
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/login" element={<Login />} />
<<<<<<< HEAD
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminPanel />} />
          <Route path="attendance" element={<AttendancePage />} />
        </Route>
=======
        <Route path="/admin" element={<AdminPanel />} />
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
