import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { api, errMsg, getId } from '../components/admin/users/userHelpers'
import useWorkforceFilters, { getDisplayRole } from './useWorkforceFilters'

const currentMonthKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export { getDisplayRole }

export default function useAdminUsers() {
  const navigate = useNavigate()

  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [todayAttendance, setTodayAttendance] = useState({})
  const [monthlyAttendance, setMonthlyAttendance] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const clearNotes = useCallback(() => {
    setError('')
    setNotice('')
  }, [])

  const load = useCallback(async () => {
    setError('')

    try {
      const month = currentMonthKey()
      const [usersRes, statsRes, todayRes, monthlyRes] = await Promise.all([
        axios.get('/api/admin/users', api),
        axios.get('/api/admin/stats', api),
        axios.get('/api/admin/attendance/today', api).catch(() => ({ data: null })),
        axios.get(`/api/admin/attendance/monthly?month=${month}`, api).catch(() => ({ data: null }))
      ])

      setUsers(Array.isArray(usersRes.data) ? usersRes.data : [])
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
    } catch (err) {
      const status = err.response?.status

      if (status === 401) {
        navigate('/login', { replace: true, state: { from: '/admin' } })
      } else if (status === 403) {
        navigate('/', { replace: true })
      } else {
        setError(errMsg(err, 'Could not load admin data. Is the server running?'))
      }
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    const timer = setTimeout(load, 0)
    return () => clearTimeout(timer)
  }, [load])

  // Called after the add/edit modal saves a user.
  const onSaved = useCallback(async (saved, wasEdit) => {
    const savedId = getId(saved)

    if (savedId) {
      setUsers(list =>
        wasEdit
          ? list.map(u => getId(u) === savedId ? { ...u, ...saved } : u)
          : [saved, ...list.filter(u => getId(u) !== savedId)]
      )
    }

    setNotice(wasEdit ? 'User profile updated successfully.' : 'User created successfully.')
    await load()
  }, [load])


  // Deactivate / reactivate / delete never happen directly: this files a request (with the reason)
  // that the Super Admin has to approve. Resolves to '' on success or an error message.
  const requestAction = useCallback(async (u, action, reason) => {
    clearNotes()
    try {
      const { data } = await axios.post(
        `/api/admin/users/${getId(u)}/action-request`,
        { action, reason },
        api
      )
      setNotice(`${data.message || 'Request sent to Super Admin for approval'}: ${u.name}.`)
      await load()
      return ''
    } catch (err) {
      return errMsg(err, 'Could not send the request')
    }
  }, [clearNotes, load])

  const { query, setQuery, filter, setFilter, filterOptions, searched, shown, counts, clearFilters } =
    useWorkforceFilters(users)

  return {
    users,
    stats,
    todayAttendance,
    monthlyAttendance,
    loading,
    error,
    notice,
    setError,
    setNotice,
    clearNotes,
    query,
    setQuery,
    filter,
    setFilter,
    filterOptions,
    searched,
    shown,
    counts,
    clearFilters,
    onSaved,
    requestAction,
    load
  }
}
