const getUserId = value => {
  if (!value) return ''
  if (typeof value === 'object') {
    return String(value._id || value.id || '')
  }
  return String(value)
}

// The box a task sits in: a QC rejection or revision takes it out of its normal status box.
export const boxOf = (task) => ({ reject: 'rejected', revision: 'revision' })[task.verdict] ||
  (awaitsManager(task) ? 'pending' : task.stage || task.status)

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
