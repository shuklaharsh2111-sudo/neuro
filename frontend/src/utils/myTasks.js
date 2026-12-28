const getUserId = value => {
  if (!value) return ''
  if (typeof value === 'object') {
    return String(value._id || value.id || '')
  }
  return String(value)
}

export const isMine = (task, user) => {
  if (!task || !user) return false

  if (user.role === 'superadmin') return Boolean(task.superAdmin)

  const id = getUserId(user.id || user._id)
  if (!id) return false

  const assignedTo = getUserId(task.assignedTo)

  const isMember = (task.members || []).some(
    member => getUserId(member) === id
  )

  const isDeliverableOwner = (task.deliverableMeta || []).some(
    deliverable =>
      getUserId(deliverable.owner) === id ||
      getUserId(deliverable.intern) === id
  )

  return assignedTo === id || isMember || isDeliverableOwner
}