import { useMemo, useState } from 'react'
import { roleLabel } from '../components/admin/users/userHelpers'

export const getDisplayRole = u =>
  u.employment?.designation?.trim() || roleLabel(u.role)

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
    if (filter === 'INACTIVE') return !u.isActive
    return getDisplayRole(u) === filter
  })

  const clearFilters = () => {
    setQuery('')
    setFilter('ALL')
  }

  return { query, setQuery, filter, setFilter, filterOptions, searched, shown, counts, clearFilters }
}
