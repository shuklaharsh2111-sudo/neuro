import { useEffect, useState } from 'react'
import axios from 'axios'
import { api, getId } from '../components/admin/users/userHelpers'

const monthKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

// Headcount overview + today's status + this month's attendance for the Workforce table.
// Used by the HR and Super Admin panels (the Admin panel loads the same data in useAdminUsers).
// Everything here is optional: if a request fails the table still works.
export default function useWorkforceExtras({ statsUrl, attendanceBase, refreshKey }) {
  const [stats, setStats] = useState(null)
  const [todayAttendance, setTodayAttendance] = useState({})
  const [monthlyAttendance, setMonthlyAttendance] = useState({})

  useEffect(() => {
    let cancelled = false

    Promise.all([
      axios.get(statsUrl, api).catch(() => ({ data: null })),
      axios.get(`${attendanceBase}/today`, api).catch(() => ({ data: null })),
      axios.get(`${attendanceBase}/monthly?month=${monthKey()}`, api).catch(() => ({ data: null }))
    ]).then(([statsRes, todayRes, monthlyRes]) => {
      if (cancelled) return

      setStats(statsRes.data)

      const todayMap = {}
      for (const person of todayRes.data?.people || []) {
        const id = getId(person)
        if (id) todayMap[id] = person.state
      }
      setTodayAttendance(todayMap)

      const monthlyMap = {}
      for (const row of monthlyRes.data?.rows || []) {
        const id = getId(row)
        if (id) {
          const present = Number(row.workingDays || 0)
          const absent = Number(row.absentDays || 0)
          monthlyMap[id] = { present, total: present + absent }
        }
      }
      setMonthlyAttendance(monthlyMap)
    })

    return () => {
      cancelled = true
    }
  }, [statsUrl, attendanceBase, refreshKey])

  return { stats, todayAttendance, monthlyAttendance }
}
