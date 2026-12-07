// Replace this mock data with API calls (e.g. axios.get('/api/tasks')) when the backend is ready.

export const currentUser = {
  name: 'Aarav Sharma',
  avatar: '', // put an image URL here; initials are shown when empty
  manager: {
    name: 'Priya Mehta',
    role: 'Reporting Manager',
  },
}

// Companies shown in the logo row. Set `logo` to an image URL to use a real logo;
// the initials badge is shown when it is empty.
export const companies = [
  { id: 'c1', name: 'Apex Health', initials: 'AH', color: '#2563eb', logo: '' },
  { id: 'c2', name: 'Bluewave Labs', initials: 'BL', color: '#0891b2', logo: '' },
  { id: 'c3', name: 'Cedar Systems', initials: 'CS', color: '#16a34a', logo: '' },
  { id: 'c4', name: 'Delta Diagnostics', initials: 'DD', color: '#d97706', logo: '' },
  { id: 'c5', name: 'Evergreen Clinics', initials: 'EC', color: '#7c3aed', logo: '' },
]

// People who can be added to a task from the Brief box.
export const teamMembers = [
  { id: 'm1', name: 'Priya Mehta' },
  { id: 'm2', name: 'Rohan Verma' },
  { id: 'm3', name: 'Sneha Iyer' },
  { id: 'm4', name: 'Karan Patel' },
  { id: 'm5', name: 'Ananya Rao' },
]

// status: 'new' | 'in_progress' | 'completed' | 'approved'
// A task counts as overdue if it is not completed/approved and its dueDate is in the past.
const daysFromNow = (d) => {
  const date = new Date()
  date.setDate(date.getDate() + d)
  return date.toISOString().slice(0, 10)
}

export const tasks = [
  { id: 1, title: 'Review patient intake form', status: 'new', dueDate: daysFromNow(2), companyId: 'c1' },
  { id: 2, title: 'Update MRI report template', status: 'new', dueDate: daysFromNow(4), companyId: 'c2' },
  { id: 3, title: 'Schedule team sync', status: 'new', dueDate: daysFromNow(1), companyId: 'c3' },
  { id: 4, title: 'Validate scan upload pipeline', status: 'in_progress', dueDate: daysFromNow(3), companyId: 'c4' },
  { id: 5, title: 'Prepare weekly summary', status: 'in_progress', dueDate: daysFromNow(1), companyId: 'c1' },
  { id: 6, title: 'Fix OCR parsing issue', status: 'in_progress', dueDate: daysFromNow(-1), companyId: 'c5' },
  { id: 7, title: 'Onboard new clinician', status: 'completed', dueDate: daysFromNow(-3), companyId: 'c2' },
  { id: 8, title: 'Archive old case files', status: 'completed', dueDate: daysFromNow(-2), companyId: 'c3' },
  { id: 9, title: 'Send compliance documents', status: 'new', dueDate: daysFromNow(-2), companyId: 'c4' },
  { id: 10, title: 'Audit access permissions', status: 'completed', dueDate: daysFromNow(-5), companyId: 'c5' },
  { id: 11, title: 'Sign off clinic SOP', status: 'approved', dueDate: daysFromNow(-4), companyId: 'c1' },
  { id: 12, title: 'Approve vendor contract', status: 'approved', dueDate: daysFromNow(-1), companyId: 'c2' },
]

export function getTaskStats(list) {
  const today = new Date().toISOString().slice(0, 10)
  return {
    new: list.filter((t) => t.status === 'new').length,
    inProgress: list.filter((t) => t.status === 'in_progress').length,
    completed: list.filter((t) => t.status === 'completed').length,
    approved: list.filter((t) => t.status === 'approved').length,
    overdue: list.filter(
      (t) => t.status !== 'completed' && t.status !== 'approved' && t.dueDate < today
    ).length,
    total: list.length,
  }
}

export function getCompanyStats(companyId) {
  return getTaskStats(tasks.filter((t) => t.companyId === companyId))
}

const DAY_MS = 24 * 60 * 60 * 1000

// Overdue tasks of one company, most delayed first, with how many days late each is.
export function getCompanyOverdueTasks(companyId) {
  const today = new Date().toISOString().slice(0, 10)
  return tasks
    .filter(
      (t) =>
        t.companyId === companyId &&
        t.status !== 'completed' &&
        t.status !== 'approved' &&
        t.dueDate < today
    )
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
