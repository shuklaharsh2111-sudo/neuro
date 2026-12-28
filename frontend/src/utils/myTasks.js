// Tasks the signed-in person is on: as owner, member, or on one of the deliverables.
export const isMine = (task, user) => {
  if (user.role === 'superadmin') return task.superAdmin
  const id = String(user.id || user._id)
  return String(task.assignedTo) === id ||
    (task.members || []).some(m => String(m) === id) ||
    (task.deliverableMeta || []).some(d => d.owner === id || d.intern === id)
}
