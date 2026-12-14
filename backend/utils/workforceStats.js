import User from '../models/User.js'
import EmployeeActionRequest from '../models/EmployeeActionRequest.js'

// Headcount numbers shown at the top of the Workforce page (Admin, HR and Super Admin share them).
export async function workforceStats() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const notDeleted = { accountStatus: { $ne: 'deleted' } }

  const [users, newUsers, deactivatedNow, approvedDeactivations, deleted, onboardingPending] =
    await Promise.all([
      // Total workforce: everyone who has not been deleted.
      User.countDocuments(notDeleted),
      // Joined (account created) in the last 30 days.
      User.countDocuments({ createdAt: { $gte: since } }),
      // Accounts deactivated in the last 30 days (stamped when the Super Admin approves).
      User.find({ deactivatedAt: { $gte: since } }).distinct('_id'),
      // Older approvals that were made before deactivatedAt existed.
      EmployeeActionRequest.find({
        action: 'deactivate',
        status: 'approved',
        reviewedAt: { $gte: since },
      }).distinct('employee'),
      // Deleted in the last 30 days.
      User.countDocuments({ accountStatus: 'deleted', deletedAt: { $gte: since } }),
      // Onboarding / document verification not finished yet.
      User.countDocuments({
        ...notDeleted,
        'verification.status': { $nin: ['Verified', 'Rejected'] },
      }),
    ])

  const deactivated = new Set([...deactivatedNow, ...approvedDeactivations].map(String)).size
  return { users, newUsers, deactivated, deleted, onboardingPending }
}
