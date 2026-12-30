import { isManager } from './roles'

const getUserId = value => {
  if (!value) return ''
  if (typeof value === 'object') {
    return String(value._id || value.id || '')
  }
  return String(value)
}

// Work has been sent to someone and their answer is still to come.
export const awaitsApproval = (task) => !task.verdict && (awaitsManager(task) || task.status === 'completed')

// True when this user is the one the work was sent to: the department manager first,
// then the task creator or Client Servicing.
export const isApprover = (task, user) => {
  const norm = v => String(v || '').trim().toLowerCase()
  if (awaitsManager(task)) {
    const step = task.departments.find(d => !d.verified)
    return isManager(user) && norm(step.name) === norm(user.department)
  }
  const id = getUserId(user?._id || user?.id)
  return norm(user?.department) === 'client servicing' || Boolean(id && getUserId(task.createdBy) === id)
}

// The box a task sits in for this user. Waiting work is QC for whoever has to approve it,
// and Pending Approval for whoever sent it. A rejection or revision wins over both.
export const boxOf = (task, user) => ({ reject: 'rejected', revision: 'revision' })[task.verdict] ||
  (awaitsApproval(task) ? (isApprover(task, user) ? 'completed' : 'pending') : task.stage || task.status)

// A team member has sent their work and the department manager has not approved it yet.
export const awaitsManager = (task) => {
  const step = (task.departments || []).find((d) => !d.verified)
  return Boolean(step?.submitted && !step.managerOk && !task.verdict)
}
export const isMine = (task, user) => {
  if (!task || !user) return false
  if (user.role === 'superadmin') return Boolean(task.superAdmin)

  const id = getUserId(user._id || user.id)
  if (!id) return false

  return (
    getUserId(task.assignedTo) === id ||
    (task.members || []).some(member => getUserId(member) === id) ||
    (task.deliverableMeta || []).some(deliverable =>
      getUserId(deliverable.owner) === id ||
      getUserId(deliverable.intern) === id
    )
  )
}
