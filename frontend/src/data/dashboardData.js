// Helpers for tasks and brands. The data itself comes from the backend (/api/tasks, /api/companies).

const DAY_MS = 24 * 60 * 60 * 1000
const todayIso = () => new Date().toISOString().slice(0, 10)
const isOpen = (t) => t.status !== 'completed' && t.status !== 'approved'

const BADGE_COLORS = ['#2563eb', '#0891b2', '#16a34a', '#d97706', '#7c3aed', '#db2777', '#0d9488', '#ea580c']

// Adds the initials and badge colour the logo row needs when a brand has no logo image.
export function decorateCompany(company) {
  const words = company.name.trim().split(/\s+/)
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : company.name.slice(0, 2)).toUpperCase()
  let hash = 0
  for (const ch of company.name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return { ...company, initials, color: BADGE_COLORS[hash % BADGE_COLORS.length] }
}

// status: 'new' | 'in_progress' | 'completed' | 'approved'
// A task counts as overdue if it is not completed/approved and its dueDate is in the past.
export function getTaskStats(list) {
  const today = todayIso()
  return {
    new: list.filter((t) => t.status === 'new').length,
    inProgress: list.filter((t) => t.status === 'in_progress').length,
    completed: list.filter((t) => t.status === 'completed').length,
    approved: list.filter((t) => t.status === 'approved').length,
    overdue: list.filter((t) => isOpen(t) && t.dueDate && t.dueDate < today).length,
    total: list.length,
  }
}

// Overdue tasks of one company, most delayed first, with how many days late each is.
export function getCompanyOverdueTasks(list, companyId) {
  const today = todayIso()
  return list
    .filter((t) => t.company === companyId && isOpen(t) && t.dueDate && t.dueDate < today)
    .map((t) => ({
      ...t,
      daysLate: Math.round((Date.parse(today) - Date.parse(t.dueDate)) / DAY_MS),
    }))
    .sort((a, b) => b.daysLate - a.daysLate)
}

// ---------- Automatic priority (driven by the due date) ----------
export const PRIORITY_META = {
  critical: { label: 'Critical', color: '#DC2626' },
  high: { label: 'High', color: '#F97316' },
  medium: { label: 'Medium', color: '#EAB308' },
  low: { label: 'Low', color: '#3B82F6' },
}

// Calendar days from today (local date) to the due date; negative when overdue.
export function daysRemaining(dueDate) {
  const now = new Date()
  const [y, m, d] = dueDate.split('-').map(Number)
  const due = Date.UTC(y, m - 1, d)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((due - today) / DAY_MS)
}

// Overdue         -> Critical (red)
// 0-2 days left   -> Critical (red)
// 3-4 days left   -> High (orange)
// 5-6 days left   -> Medium (yellow)
// 7+ days left    -> Low (blue)
// Completed/approved tasks are not incomplete, so they get no priority.
export function getAutoPriority(dueDate, status = 'new') {
  if (!dueDate || status === 'completed' || status === 'approved') return null

  const days = daysRemaining(dueDate)
  let key = 'low'
  if (days <= 2) key = 'critical'
  else if (days <= 4) key = 'high'
  else if (days <= 6) key = 'medium'

  return { key, days, overdue: days < 0, ...PRIORITY_META[key] }
}

// ---------- Brand health (drives the colour of each brand's ring) ----------
export const HEALTH_META = {
  healthy: { label: 'Healthy', color: '#22a447' },
  watch: { label: 'Needs attention', color: '#e6a100' },
  critical: { label: 'At risk', color: '#e5484d' },
  idle: { label: 'No tasks yet', color: '#9ca3af' },
}

// Green:  nothing overdue (or every task is finished).
// Amber:  1-2 overdue tasks, or 2+ tasks due within 2 days.
// Red:    3+ overdue tasks, or 40%+ of the open tasks are overdue.
// Grey:   the brand has no tasks yet.
export function getBrandHealth(list, companyId) {
  return getTaskHealth(list.filter((t) => t.company === companyId))
}

// The same rules for any set of tasks, e.g. one person's.
export function getTaskHealth(mine) {
  const open = mine.filter(isOpen)
  const overdue = open.filter((t) => t.dueDate && daysRemaining(t.dueDate) < 0).length
  const dueSoon = open.filter((t) => {
    if (!t.dueDate) return false
    const d = daysRemaining(t.dueDate)
    return d >= 0 && d <= 2
  }).length

  let key = 'healthy'
  if (mine.length === 0) key = 'idle'
  else if (overdue >= 3 || (open.length > 0 && overdue / open.length >= 0.4)) key = 'critical'
  else if (overdue >= 1 || dueSoon >= 2) key = 'watch'

  const detail =
    key === 'idle'
      ? 'No tasks yet'
      : `${overdue} overdue · ${dueSoon} due soon · ${open.length} open of ${mine.length}`
  return { key, ...HEALTH_META[key], overdue, dueSoon, open: open.length, total: mine.length, detail }
}
