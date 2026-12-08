export const DAY = 24 * 60 * 60 * 1000

export const EXITED = ['Resigned', 'Terminated', 'Absconded']

export const toDate = value => {
  const d = value ? new Date(value) : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}

export const fmtDate = value => {
  const d = toDate(value)
  return d
    ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'
}

// Whole days from today until the date (negative = already passed).
export const daysUntil = value => {
  const d = toDate(value)
  if (!d) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(d)
  target.setHours(0, 0, 0, 0)
  return Math.round((target - today) / DAY)
}

export const dueLabel = days => {
  if (days === null) return ''
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days > 1) return `in ${days} days`
  return `${Math.abs(days)} day${days === -1 ? '' : 's'} overdue`
}

export const statusTone = status => {
  switch (status) {
    case 'Confirmed':
    case 'Verified':
      return 'good'
    case 'Probation':
    case 'In Progress':
      return 'warn'
    case 'Notice Period':
      return 'orange'
    case 'Resigned':
    case 'Terminated':
    case 'Absconded':
    case 'Rejected':
      return 'bad'
    default:
      return 'muted'
  }
}

export const isActiveEmployee = u =>
  u.isActive !== false && !EXITED.includes(u.employment?.status)
