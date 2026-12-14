import User from '../models/User.js'
import EmployeeActionRequest from '../models/EmployeeActionRequest.js'
import { validId } from './employees.js'

// Account actions never run directly. Admins and HR file a request (with a reason) and only the
// super admin can approve it. See routes/superAdmin.js for the approval.
export const ACTIONS = ['deactivate', 'reactivate', 'delete']
export const REASON_MIN = 3
export const REASON_MAX = 500

const bad = (message, status = 400) => Object.assign(new Error(message), { status })

export async function submitActionRequest({ targetId, action, reason, requester }) {
  if (!validId(targetId)) throw bad('Invalid user id')
  if (!ACTIONS.includes(action)) throw bad('Action must be deactivate, reactivate or delete')

  const note = String(reason || '').trim()
  if (note.length < REASON_MIN) throw bad('Please write the reason for this request')
  if (note.length > REASON_MAX) throw bad(`The reason can be at most ${REASON_MAX} characters`)

  if (String(targetId) === String(requester._id)) {
    throw bad('You cannot request an action on your own account')
  }
  const employee = await User.findById(targetId)
  if (!employee) throw bad('Employee not found', 404)
  if (employee.role === 'admin' && requester.role !== 'admin') {
    throw bad('Only an admin can request actions on admin accounts', 403)
  }
  if (employee.accountStatus === 'deleted') throw bad('This account is already deleted')
  const deactivated = employee.accountStatus === 'deactivated' || employee.isActive === false
  if (action === 'deactivate' && deactivated) throw bad('This account is already deactivated')
  if (action === 'reactivate' && !deactivated) throw bad('Only a deactivated account can be reactivated')

  const pending = await EmployeeActionRequest.findOne({ employee: targetId, status: 'pending' })
  if (pending) throw bad('An action request for this employee is already pending', 409)

  try {
    return await EmployeeActionRequest.create({
      employee: targetId,
      requestedBy: requester._id,
      action,
      reason: note,
    })
  } catch (err) {
    if (err?.code === 11000) throw bad('A pending request already exists for this employee', 409)
    throw err
  }
}

// Adds `pendingAction` ('deactivate' | 'reactivate' | 'delete' | null) to serialized users.
export async function withPendingActions(users) {
  const pending = await EmployeeActionRequest.find({ status: 'pending' }).select('employee action').lean()
  const byEmployee = new Map(pending.map((r) => [String(r.employee), r.action]))
  return users.map((u) => ({ ...u, pendingAction: byEmployee.get(String(u.id)) || null }))
}
