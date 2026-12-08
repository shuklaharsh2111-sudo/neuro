// Small formatting helpers used by the HR dashboard.

export const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U'

export const roleName = (role) => {
  if (!role) return '—'
  if (role === 'hr') return 'HR'
  if (role === 'admin') return 'Admin'
  return 'Employee'
}

export const fmtTime = (value) => {
  const date = value ? new Date(value) : null

  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : '—'
}

export const fmtDate = (value) => {
  const date = value ? new Date(value) : null

  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'
}
