import mongoose from 'mongoose'
import User from '../models/User.js'
import { purgeDate } from './purgeDeleted.js'
// Helpers shared by the admin API (/api/admin) and the HR API (/api/hr),
// so both panels read and write employee records the same way.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const validId = (id) => mongoose.isValidObjectId(id)
export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Profile sections stored on the user document (edited from the HR panel).
export const PROFILE_SECTIONS = [
  'personal',
  'employment',
  'responsibilities',
  'payroll',
  'statutory',
  'documents',
  'verification',
  'assets',
  'systemAccess',
  'hrNotes',
]
export const generateEmployeeId = async (employmentType) => {
  const prefix = employmentType === 'Internship'
    ? 'INT'
    : employmentType === 'Full-time'
      ? 'EMP'
      : null
  if (!prefix) {
    throw Object.assign(new Error('Select a valid employment type: Full-time or Internship'), { status: 400 })
  }
  const existing = await User.find({
    employeeId: { $regex: `^${prefix}\\d+$`, $options: 'i' },
  }).select('employeeId').lean()
  const used = new Set(
    existing.map(user => Number(user.employeeId.slice(prefix.length)))
      .filter(number => Number.isInteger(number) && number > 0)
  )
  let next = 1
  while (used.has(next)) next++
  return `${prefix}${String(next).padStart(3, '0')}`
}
export const createUserWithEmployeeId = async (doc) => {
  const employmentType = doc.employment?.type
  for (let attempt = 0; attempt < 10; attempt++) {
    doc.employeeId = await generateEmployeeId(employmentType)
    try {
      return await User.create(doc)
    } catch (error) {
      if (error?.code === 11000 && (error?.keyPattern?.employeeId || error?.keyValue?.employeeId)) {
        continue
      }
      throw error
    }
  }
  throw Object.assign(new Error('Could not generate a unique employee code. Please try again.'), { status: 409 })
}
export const serialize = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  avatar: u.avatar || '',
  employeeId: u.employeeId || '',
  isActive: u.isActive !== false,
  statusReason: u.statusReason || '',
  accountStatus: u.accountStatus || (u.isActive === false ? 'deactivated' : 'active'),
  deactivatedAt: u.deactivatedAt || null,
  deletedAt: u.deletedAt || null,
  purgeAt: u.accountStatus === 'deleted' ? purgeDate(u.deletedAt) : null,
  manager: u.manager
    ? {
      id: u.manager._id ?? u.manager,
      name: u.manager.name || '',
    }
    : null,
  personal: u.personal || {},
  employment: u.employment || {},
  responsibilities: u.responsibilities || {},
  payroll: u.payroll || {},
  statutory: u.statutory || {},
  documents: u.documents || [],
  verification: u.verification || {},
  assets: u.assets || [],
  systemAccess: u.systemAccess || {},
  hrNotes: u.hrNotes || {},
  createdAt: u.createdAt,
})
export const populateUser = async (user) => {
  await user.populate([
    { path: 'manager', select: 'name employeeId' },
    { path: 'employment.reportingManager', select: 'name employeeId' },
    { path: 'employment.functionalManager', select: 'name employeeId' },
    { path: 'verification.verifiedBy', select: 'name employeeId' },
    { path: 'hrNotes.interviewer', select: 'name employeeId' },
  ])
  return user
}
// Query with every reference populated, ready for `serialize`.
export const populatedUsers = (filter = {}) =>
  User.find(filter)
    .populate('manager', 'name employeeId')
    .populate('employment.reportingManager', 'name employeeId')
    .populate('employment.functionalManager', 'name employeeId')
    .sort({ createdAt: -1 })
