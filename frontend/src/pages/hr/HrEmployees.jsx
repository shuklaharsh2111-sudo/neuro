import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import axios from 'axios'
import HrPageHeader from '../../components/hr/HrPageHeader'
import HrDirectory from '../../components/hr/HrDirectory'

export default function HrEmployees() {
  const { me, users, loading, error, notice, openAdd, openEdit, requestAccountAction } = useOutletContext()
  const [todayAttendance, setTodayAttendance] = useState({})
  const [monthlyAttendance, setMonthlyAttendance] = useState({})

  // The directory shows the same presence and monthly totals as the admin table.
  useEffect(() => {
    let cancelled = false

    axios
      .get('/api/hr/dashboard', { withCredentials: true })
      .then(({ data }) => {
        if (cancelled) return

        const todayMap = {}
        for (const person of data.presentToday || []) {
          todayMap[person.id] = person.online ? 'online' : 'left'
        }
        for (const person of data.absentToday || []) {
          todayMap[person.id] = 'absent'
        }

        // Make sure this says todayMap, NOT today
        setTodayAttendance(todayMap)
        setMonthlyAttendance(data.monthlyAttendance || {})
      })
      .catch(() => {
        // Attendance is optional; the rest of the directory still works.
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="admin-window au-page hp-page">
      <HrPageHeader
        title="workforce"
        subtitle="Search the directory and open any employee record."
        onOnboard={openAdd}
      />

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <HrDirectory
          users={users}
          me={me}
          todayAttendance={todayAttendance}
          monthlyAttendance={monthlyAttendance}
          onEdit={openEdit}
          onActionRequest={requestAccountAction}
        />
      )}
    </div>
  )
}