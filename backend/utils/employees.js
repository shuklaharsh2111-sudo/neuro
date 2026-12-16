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
export const generateEmployeeId = async () => {
  const year = new Date().getFullYear()
  const prefix = `NEU-${year}-`
  const lastEmployee = await User.findOne({
    employeeId: { $regex: `^${prefix}` },
  }).sort({ employeeId: -1 })
  const lastNumber = lastEmployee?.employeeId
    ? Number(lastEmployee.employeeId.split('-').pop())
    : 0
  return `${prefix}${String(lastNumber + 1).padStart(4, '0')}`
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
