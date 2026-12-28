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