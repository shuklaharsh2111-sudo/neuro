import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { api, errMsg, getId, roleLabel } from '../components/admin/users/userHelpers'

const currentMonthKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export const getDisplayRole = u =>
  u.employment?.designation?.trim() || roleLabel(u.role)

export default function useAdminUsers() {
  const navigate = useNavigate()

  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [todayAttendance, setTodayAttendance] = useState({})
  const [monthlyAttendance, setMonthlyAttendance] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL')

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

  const refreshStats = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/admin/stats', api)
      setStats(data)
    } catch {
      // Stats refresh is optional after an action.
    }
  }, [])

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


  const toggleActive = useCallback(async u => {
    clearNotes()
    try {
      const { data } = await axios.patch(
        `/api/admin/users/${getId(u)}`,
        { isActive: !u.isActive },
        api
      )
      setUsers(list =>
        list.map(x => getId(x) === getId(data) ? { ...x, ...data } : x)
      )
      setNotice(
        data.isActive
          ? `${data.name} was reactivated.`
          : `${data.name} was deactivated.`
      )
      await load()
      return true
    } catch (err) {
      setError(errMsg(err, 'Could not update user'))
      return false
    }
  }, [clearNotes, load])


  // Called after the delete modal succeeds.
  const onDeleted = useCallback(async user => {
    setUsers(list =>
      list
        .filter(x => getId(x) !== getId(user))
        .map(x => ({
          ...x,
          manager: getId(x.manager) === getId(user) ? null : x.manager
        }))
    )

    setNotice(`${user.name} was deleted.`)
    await refreshStats()
  }, [refreshStats])

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase()

    return users.filter(u => {
      if (!q) return true

      const text = [
        u.name,
        u.email,
        u.employeeId,
        u.role,
        u.manager?.name,
        u.employment?.reportingManager?.name,
        u.employment?.department,
        u.employment?.designation,
        u.personal?.mobile,
        u.personal?.personalMobile,
        u.personal?.personalEmail
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return text.includes(q)
    })
  }, [users, query])

  const filterOptions = useMemo(() => {
    const map = new Map()
    for (const u of searched) {
      const label = getDisplayRole(u)
      map.set(label, (map.get(label) || 0) + 1)
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label, count]) => ({ key: label, label, count }))
  }, [searched])

  const counts = {
    admin: searched.filter(u => u.role === 'admin').length,
    hr: searched.filter(u => u.role === 'hr').length,
    user: searched.filter(u => u.role === 'user').length,
    INACTIVE: searched.filter(u => !u.isActive).length
  }

  const shown = searched.filter(u => {
    if (filter === 'ALL') return true
    if (filter === 'INACTIVE') return !u.isActive
    return getDisplayRole(u) === filter
  })

  const clearFilters = () => {
    setQuery('')
    setFilter('ALL')
  }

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
    toggleActive,
    onDeleted,
    load
  }
}
