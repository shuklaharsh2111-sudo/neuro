import { useMemo, useState } from 'react'
import { roleLabel } from '../components/admin/users/userHelpers'

export const getDisplayRole = u =>
  u.employment?.designation?.trim() || roleLabel(u.role)

const DAY_MS = 24 * 60 * 60 * 1000
const within30Days = value => {
  const t = value ? new Date(value).getTime() : NaN
  return !Number.isNaN(t) && Date.now() - t <= 30 * DAY_MS
}

// Same rules as the Overview badges (backend/utils/workforceStats.js), so a badge's number
// matches the rows shown when it is clicked.
const matchesStat = (u, key) => {
  const deleted = u.accountStatus === 'deleted'
  switch (key) {
    case 'STAT:total':
      return !deleted
    case 'STAT:new':
      return within30Days(u.createdAt)
    case 'STAT:deactivated':
      return !deleted && !u.isActive && within30Days(u.deactivatedAt)
    case 'STAT:deleted':
      return deleted && within30Days(u.deletedAt)
    case 'STAT:onboarding':
      return !deleted && !['Verified', 'Rejected'].includes(u.verification?.status)
    default:
      return true
  }
}

// Search box + designation filter for the Workforce table (shared by Admin, HR and Super Admin).
export default function useWorkforceFilters(users) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL')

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
    if (filter.startsWith('STAT:')) return matchesStat(u, filter)
    if (filter === 'INACTIVE') return !u.isActive
    return getDisplayRole(u) === filter
  })

  const clearFilters = () => {
    setQuery('')
    setFilter('ALL')
  }

  return { query, setQuery, filter, setFilter, filterOptions, searched, shown, counts, clearFilters }
}
