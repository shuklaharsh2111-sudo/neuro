// Tasks the signed-in person is on: as owner, member, or on one of the deliverables.
export const isMine = (task, user) => {
  if (user.role === 'superadmin') return task.superAdmin
  const id = String(user.id || user._id)
  return String(task.assignedTo) === id ||
    (task.members || []).some(m => String(m) === id) ||
    (task.deliverableMeta || []).some(d => d.owner === id || d.intern === id)
}

// The box a task sits in: a QC rejection or revision takes it out of its normal status box.
export const boxOf = (task) => ({ reject: 'rejected', revision: 'revision' })[task.verdict] ||
  (awaitsManager(task) ? 'pending' : task.status)

// A team member has sent their work and the department manager has not approved it yet.
export const awaitsManager = (task) => {
  const step = (task.departments || []).find((d) => !d.verified)
  return Boolean(step?.submitted && !step.managerOk && !task.verdict)
}
