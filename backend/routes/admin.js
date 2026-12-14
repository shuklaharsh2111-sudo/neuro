
import { Router } from 'express'
import User from '../models/User.js'
import Task from '../models/Task.js'
import Session from '../models/Session.js'
import EmployeeActionRequest from '../models/EmployeeActionRequest.js'
import attendanceRoutes from './adminAttendance.js'
import companyRoutes from './adminCompanies.js'
import presenceRoutes from './adminPresence.js'
import { protect, adminOnly } from '../middleware/auth.js'
import { isSuperAdminEmail } from '../utils/superAdmin.js'
import { submitActionRequest, withPendingActions } from '../utils/actionRequests.js'
import upload from '../middleware/upload.js'
import uploadToCloudinary from '../utils/uploadToCloudinary.js'
import UserEditHistory from '../models/UserEditHistory.js'
import {
  EMAIL_RE,
  PROFILE_SECTIONS,
  escapeRegex,
  generateEmployeeId,
  populateUser,
  populatedUsers,
  serialize,
  validId,
} from '../utils/employees.js'

const router = Router()

router.use(protect, adminOnly)

// Admins manage accounts and access. Employee records (payroll, documents,
// onboarding...) live in the separate HR panel: see routes/hr.js.
const ROLES = ['user', 'hr', 'admin']

// Overview numbers for the admin dashboard.
router.get('/stats', async (req, res, next) => {
  try {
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

    res.json({ users, newUsers, deactivated, deleted, onboardingPending })
  } catch (error) {
    next(error)
  }
})

// List users with optional search.
router.get('/users', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim()
    const regex = q ? new RegExp(escapeRegex(q), 'i') : null

    const filter = regex
      ? {
        $or: [
          { name: regex },
          { email: regex },
          { employeeId: regex },
          { 'employment.department': regex },
          { 'employment.designation': regex },
        ],
      }
      : {}

    const users = await populatedUsers(filter)

    res.json(await withPendingActions(users.map(serialize)))
  } catch (error) {
    next(error)
  }
})


router.get('/users/:id/edit-history', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!validId(id)) {
      return res.status(400).json({ message: 'Invalid user id' })
    }
    const employee = await User.findById(id).select('_id')
    if (!employee) {
      return res.status(404).json({ message: 'User not found' })
    }
    const history = await UserEditHistory.find({ employee: id })
      .sort({ editedAt: -1 })
      .populate('editedBy', 'name email role')
      .lean()
    res.json({
      totalEdits: history.length,
      history,
    })
  } catch (error) {
    next(error)
  }
})

// Create user / employee.
router.post('/users', async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role = 'user',
      manager = null,
      ...hrData
    } = req.body || {}

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required',
      })
    }

    if (!EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ message: 'Enter a valid email address' })
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters',
      })
    }

    if (!ROLES.includes(role)) {
      return res.status(400).json({
        message: 'Role must be user, hr or admin',
      })
    }

    if (manager && (!validId(manager) || !(await User.exists({ _id: manager })))) {
      return res.status(400).json({
        message: 'Selected manager does not exist',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    if (isSuperAdminEmail(normalizedEmail) || (await User.findOne({ email: normalizedEmail }))) {
      return res.status(409).json({
        message: 'A user with this email already exists',
      })
    }

    const employeeId = String(hrData.employeeId || '').trim() || await generateEmployeeId()

    const doc = {
      name: name.trim(),
      email: normalizedEmail,
      password,
      role,
      manager: manager || null,
      employeeId,
    }
    if (hrData.avatar !== undefined) doc.avatar = hrData.avatar
    for (const key of PROFILE_SECTIONS) {
      if (hrData[key] !== undefined) doc[key] = hrData[key]
    }

    const user = await User.create(doc)

    await populateUser(user)
    res.status(201).json(serialize(user))
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'That employee ID or email is already in use' })
    }
    next(error)
  }
})

// Update existing user and HR profile.
router.patch('/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params

    if (!validId(id)) {
      return res.status(400).json({ message: 'Invalid user id' })
    }

    const user = await User.findById(id).select('+password')
    const beforeEdit = user.toObject()
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const {
      name,
      email,
      role,
      isActive,
      manager,
      password,
      employeeId,
      personal,
      employment,
      responsibilities,
      payroll,
      statutory,
      documents,
      verification,
      assets,
      systemAccess,
      hrNotes,
      avatar,
    } = req.body || {}

    const isSelf = String(user._id) === String(req.user._id)

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'Name cannot be empty' })
      }
      user.name = String(name).trim()
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase()

      if (!EMAIL_RE.test(normalizedEmail)) {
        return res.status(400).json({ message: 'Enter a valid email address' })
      }

      const emailExists =
        isSuperAdminEmail(normalizedEmail) ||
        (await User.findOne({
          email: normalizedEmail,
          _id: { $ne: user._id },
        }))

      if (emailExists) {
        return res.status(409).json({
          message: 'A user with this email already exists',
        })
      }

      user.email = normalizedEmail
    }

    if (role !== undefined) {
      if (!ROLES.includes(role)) {
        return res.status(400).json({
          message: 'Role must be user, hr or admin',
        })
      }

      if (isSelf && role !== 'admin') {
        return res.status(400).json({
          message: 'You cannot remove your own admin role',
        })
      }

      user.role = role
    }


    // Activating or deactivating an account is never done directly: it needs a request that the
    // super admin approves (POST /users/:id/action-request).
    if (isActive !== undefined && Boolean(isActive) !== (user.isActive !== false)) {
      return res.status(403).json({
        message: 'Activating or deactivating an account needs Super Admin approval. Send an action request instead.',
      })
    }

    if (manager !== undefined) {
      if (manager && String(manager) === String(user._id)) {
        return res.status(400).json({
          message: 'A user cannot report to themselves',
        })
      }

      if (manager && (!validId(manager) || !(await User.exists({ _id: manager })))) {
        return res.status(400).json({
          message: 'Selected manager does not exist',
        })
      }

      user.manager = manager || null
    }

    if (password) {
      if (String(password).length < 6) {
        return res.status(400).json({
          message: 'Password must be at least 6 characters',
        })
      }

      user.password = password
    }

    if (employeeId !== undefined) {
      const trimmedId = String(employeeId || '').trim()
      user.employeeId = trimmedId || user.employeeId || null
    }

    if (avatar !== undefined) user.avatar = avatar

    const sections = {
      personal,
      employment,
      responsibilities,
      payroll,
      statutory,
      documents,
      verification,
      assets,
      systemAccess,
      hrNotes,
    }

    for (const key of PROFILE_SECTIONS) {
      if (sections[key] !== undefined) {
        user.set(key, sections[key])
      }
    }

    await user.save()
    const afterEdit = user.toObject()
    const changes = []
    const sensitiveFields = [
      'password',
      'statutory.pan',
      'statutory.aadhaarReference',
      'statutory.bankAccountNumber',
      'statutory.bankAccountHolderName',
      'statutory.ifsc',
    ]

    const flatten = (obj, prefix = '') => {
      const result = {}

      for (const [key, value] of Object.entries(obj || {})) {
        const path = prefix ? `${prefix}.${key}` : key

        if (
          value &&
          typeof value === 'object' &&
          !Array.isArray(value) &&
          !(value instanceof Date) &&
          !value._bsontype
        ) {
          Object.assign(result, flatten(value, path))
        } else {
          result[path] = value
        }
      }

      return result
    }

    const oldFields = flatten(beforeEdit)
    const newFields = flatten(afterEdit)

    for (const field of new Set([
      ...Object.keys(oldFields),
      ...Object.keys(newFields),
    ])) {
      if (
        ['_id', '__v', 'createdAt', 'updatedAt'].includes(field) ||
        field.startsWith('password')
      ) continue

      const oldValue = oldFields[field] ?? null
      const newValue = newFields[field] ?? null

      if (JSON.stringify(oldValue) === JSON.stringify(newValue)) continue

      const sensitive = sensitiveFields.includes(field)

      changes.push({
        field,
        oldValue: sensitive ? null : oldValue,
        newValue: sensitive ? null : newValue,
        sensitive,
      })
    }

    if (changes.length) {
      await UserEditHistory.create({
        employee: user._id,
        editedBy: req.user._id,
        editorName: req.user.name || req.user.email,
        editorRole: req.user.role || '',
        changes,
        editedAt: new Date(),
      })
    }
    await populateUser(user)

    res.json(serialize(user))
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'That employee ID or email is already in use' })
    }
    next(error)
  }
})

// Upload employee photo or HR documents.
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a file' })
    }

    const folder = String(req.body.folder || 'neuro/employees')
    const uploaded = await uploadToCloudinary(req.file, folder)

    res.status(201).json(uploaded)
  } catch (error) {
    next(error)
  }
})

// Ask the super admin to deactivate, reactivate or delete an account. Nothing changes until it is
// approved, and a reason is required.
router.post('/users/:id/action-request', async (req, res, next) => {
  try {
    const { action, reason } = req.body || {}
    const request = await submitActionRequest({
      targetId: req.params.id,
      action,
      reason,
      requester: req.user,
    })
    res.status(201).json({ message: 'Request sent to Super Admin for approval', request })
  } catch (error) {
    next(error)
  }
})

// Login-based attendance (today / history / monthly)
router.use('/attendance', attendanceRoutes)

// Companies (name, email, logo) and who is online right now
router.use('/companies', companyRoutes)
router.use('/presence', presenceRoutes)

export default router
