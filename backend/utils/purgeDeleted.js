import User from '../models/User.js'
import Task from '../models/Task.js'
import Session from '../models/Session.js'
import Leave from '../models/Leave.js'
import UserEditHistory from '../models/UserEditHistory.js'
import EmployeeActionRequest from '../models/EmployeeActionRequest.js'

// A deleted account is kept as a backup for 30 days (shown as DELETED in Workforce),
// then it is removed for good.
export const DELETED_RETENTION_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

export const purgeDate = (deletedAt) =>
  deletedAt ? new Date(new Date(deletedAt).getTime() + DELETED_RETENTION_DAYS * DAY_MS) : null

// Permanently removes accounts deleted more than 30 days ago, with the data tied to them.
export async function purgeExpiredDeletedUsers() {
  const cutoff = new Date(Date.now() - DELETED_RETENTION_DAYS * DAY_MS)
  const expired = await User.find({
    accountStatus: 'deleted',
    deletedAt: { $ne: null, $lte: cutoff },
  }).select('_id')
  if (expired.length === 0) return 0

  const ids = expired.map((u) => u._id)
  await User.deleteMany({ _id: { $in: ids } })
  await Promise.all([
    Task.deleteMany({ assignedTo: { $in: ids } }),
    Session.deleteMany({ user: { $in: ids } }),
    Leave.deleteMany({ employee: { $in: ids } }),
    UserEditHistory.deleteMany({ employee: { $in: ids } }),
    EmployeeActionRequest.deleteMany({ employee: { $in: ids } }),
    User.updateMany({ manager: { $in: ids } }, { $set: { manager: null } }),
    User.updateMany({ 'employment.reportingManager': { $in: ids } }, { $set: { 'employment.reportingManager': null } }),
    User.updateMany({ 'employment.functionalManager': { $in: ids } }, { $set: { 'employment.functionalManager': null } }),
  ])
  return ids.length
}

// Runs once at start-up and then every hour.
export function startPurgeJob() {
  const run = () =>
    purgeExpiredDeletedUsers()
      .then((n) => n && console.log(`Permanently removed ${n} account(s) deleted more than ${DELETED_RETENTION_DAYS} days ago.`))
      .catch((err) => console.error('Purge of deleted accounts failed:', err.message))
  run()
  setInterval(run, 60 * 60 * 1000).unref()
}
