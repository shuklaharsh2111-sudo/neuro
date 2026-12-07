// Replace this mock data with API calls (e.g. axios.get('/api/tasks')) when the backend is ready.

export const currentUser = {
  name: 'Aarav Sharma',
  avatar: '', // put an image URL here; initials are shown when empty
  manager: {
    name: 'Priya Mehta',
    role: 'Reporting Manager',
  },
}

// status: 'new' | 'in_progress' | 'completed'
// A task counts as overdue if it is not completed and its dueDate is in the past.
const daysFromNow = (d) => {
  const date = new Date()
  date.setDate(date.getDate() + d)
  return date.toISOString().slice(0, 10)
}

export const tasks = [
  { id: 1, title: 'Review patient intake form', status: 'new', dueDate: daysFromNow(2) },
  { id: 2, title: 'Update MRI report template', status: 'new', dueDate: daysFromNow(4) },
  { id: 3, title: 'Schedule team sync', status: 'new', dueDate: daysFromNow(1) },
  { id: 4, title: 'Validate scan upload pipeline', status: 'in_progress', dueDate: daysFromNow(3) },
  { id: 5, title: 'Prepare weekly summary', status: 'in_progress', dueDate: daysFromNow(1) },
  { id: 6, title: 'Fix OCR parsing issue', status: 'in_progress', dueDate: daysFromNow(-1) },
  { id: 7, title: 'Onboard new clinician', status: 'completed', dueDate: daysFromNow(-3) },
  { id: 8, title: 'Archive old case files', status: 'completed', dueDate: daysFromNow(-2) },
  { id: 9, title: 'Send compliance documents', status: 'new', dueDate: daysFromNow(-2) },
  { id: 10, title: 'Audit access permissions', status: 'completed', dueDate: daysFromNow(-5) },
]

export function getTaskStats(list) {
  const today = new Date().toISOString().slice(0, 10)
  return {
    new: list.filter((t) => t.status === 'new').length,
    inProgress: list.filter((t) => t.status === 'in_progress').length,
    completed: list.filter((t) => t.status === 'completed').length,
    overdue: list.filter((t) => t.status !== 'completed' && t.dueDate < today).length,
    total: list.length,
  }
}
