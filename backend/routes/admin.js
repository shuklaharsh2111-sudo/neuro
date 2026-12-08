
import { Router } from 'express'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Task from '../models/Task.js'
import Session from '../models/Session.js'
import attendanceRoutes from './adminAttendance.js'
import companyRoutes from './adminCompanies.js'
import presenceRoutes from './adminPresence.js'
import { protect, adminOnly } from '../middleware/auth.js'
import upload from '../middleware/upload.js'
import uploadToCloudinary from '../utils/uploadToCloudinary.js'

const router = Router()

router.use(protect, adminOnly)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ROLES = ['user', 'admin']
const validId = (id) => mongoose.isValidObjectId(id)

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const generateEmployeeId = async () => {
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

const serialize = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  avatar: u.avatar || '',
  employeeId: u.employeeId || '',
  isActive: u.isActive !== false,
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

const populateUser = async (user) => {
  await user.populate([
    { path: 'manager', select: 'name employeeId' },
    { path: 'employment.reportingManager', select: 'name employeeId' },
    { path: 'employment.functionalManager', select: 'name employeeId' },
    { path: 'verification.verifiedBy', select: 'name employeeId' },
    { path: 'hrNotes.interviewer', select: 'name employeeId' },
  ])
  return user
}

// Overview numbers for the admin dashboard.
router.get('/stats', async (req, res, next) => {
  try {
    const [users, admins, inactive, tasks, overdue] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ isActive: false }),
      Task.countDocuments(),
      Task.countDocuments({
        status: { $ne: 'completed' },
        dueDate: { $lt: new Date() },
      }),
    ])

    res.json({ users, admins, inactive, tasks, overdue })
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

    const users = await User.find(filter)
      .populate('manager', 'name employeeId')
      .populate('employment.reportingManager', 'name employeeId')
      .populate('employment.functionalManager', 'name employeeId')
      .sort({ createdAt: -1 })

    res.json(users.map(serialize))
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
        message: 'Role must be user or admin',
      })
    }

    if (manager && (!validId(manager) || !(await User.exists({ _id: manager })))) {
      return res.status(400).json({
        message: 'Selected manager does not exist',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({
        message: 'A user with this email already exists',
      })
    }

    const employeeId = hrData.employeeId || await generateEmployeeId()

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role,
      manager: manager || null,
      ...hrData,
      employeeId,
    })

    await populateUser(user)
    res.status(201).json(serialize(user))
  } catch (error) {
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

      const emailExists = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      })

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
          message: 'Role must be user or admin',
        })
      }

      if (isSelf && role !== 'admin') {
        return res.status(400).json({
          message: 'You cannot remove your own admin role',
        })
      }

      user.role = role
    }

    if (isActive !== undefined) {
      if (isSelf && !isActive) {
        return res.status(400).json({
          message: 'You cannot deactivate your own account',
        })
      }

      user.isActive = Boolean(isActive)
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

    if (employeeId !== undefined) user.employeeId = employeeId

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

    for (const [key, value] of Object.entries(sections)) {
      if (value !== undefined) {
        user.set(key, value)
      }
    }

    await user.save()
    await populateUser(user)

    res.json(serialize(user))
  } catch (error) {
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

// Delete user and assigned tasks.
router.delete('/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params

    if (!validId(id)) {
      return res.status(400).json({ message: 'Invalid user id' })
    }

    if (String(id) === String(req.user._id)) {
      return res.status(400).json({
        message: 'You cannot delete your own account',
      })
    }

    const user = await User.findByIdAndDelete(id)

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    await Promise.all([
      Task.deleteMany({ assignedTo: id }),
      User.updateMany({ manager: id }, { $set: { manager: null } }),
      User.updateMany(
        { 'employment.reportingManager': id },
        { $set: { 'employment.reportingManager': null } },
      ),
      User.updateMany(
        { 'employment.functionalManager': id },
        { $set: { 'employment.functionalManager': null } },
      ),
      User.updateMany(
        { 'verification.verifiedBy': id },
        { $set: { 'verification.verifiedBy': null } },
      ),
      User.updateMany(
        { 'hrNotes.interviewer': id },
        { $set: { 'hrNotes.interviewer': null } },
      ),
    ])

    res.json({ message: 'User deleted' })
  } catch (error) {
    next(error)
  }
  await Promise.all([
    Task.deleteMany({ assignedTo: id }),
    Session.deleteMany({ user: id }),
    User.updateMany({ manager: id }, { $set: { manager: null } }),
  ])
  res.json({ message: 'User deleted' })
})

// Login-based attendance (today / history / monthly)
router.use('/attendance', attendanceRoutes)

// Companies (name, email, logo) and who is online right now
router.use('/companies', companyRoutes)
router.use('/presence', presenceRoutes)

export default router
