import { Router } from 'express'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Task from '../models/Task.js'
import Session from '../models/Session.js'
import attendanceRoutes from './adminAttendance.js'
import companyRoutes from './adminCompanies.js'
import presenceRoutes from './adminPresence.js'
import { protect, adminOnly } from '../middleware/auth.js'

const router = Router()

// Every admin route needs a real login with the admin role.
router.use(protect, adminOnly)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ROLES = ['user', 'admin']

const serialize = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  isActive: u.isActive !== false,
  manager: u.manager ? { id: u.manager._id ?? u.manager, name: u.manager.name } : null,
  createdAt: u.createdAt,
})

const validId = (id) => mongoose.isValidObjectId(id)

// Overview numbers for the admin dashboard.
router.get('/stats', async (req, res) => {
  const [users, admins, inactive, tasks, overdue] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ isActive: false }),
    Task.countDocuments(),
    Task.countDocuments({ status: { $ne: 'completed' }, dueDate: { $lt: new Date() } }),
  ])
  res.json({ users, admins, inactive, tasks, overdue })
})

// List users (optional ?q= search on name/email).
router.get('/users', async (req, res) => {
  const q = String(req.query.q || '').trim()
  const filter = q
    ? {
        $or: [
          { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
          { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
        ],
      }
    : {}
  const users = await User.find(filter).populate('manager', 'name').sort({ createdAt: -1 })
  res.json(users.map(serialize))
})

// Admin adds a user.
router.post('/users', async (req, res) => {
  const { name, email, password, role = 'user', manager = null } = req.body || {}

  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' })
  }
  if (!EMAIL_RE.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address' })
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' })
  }
  if (!ROLES.includes(role)) {
    return res.status(400).json({ message: 'Role must be user or admin' })
  }
  if (manager && (!validId(manager) || !(await User.exists({ _id: manager })))) {
    return res.status(400).json({ message: 'Selected manager does not exist' })
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (await User.findOne({ email: normalizedEmail })) {
    return res.status(409).json({ message: 'A user with this email already exists' })
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role,
    manager: manager || null,
  })
  await user.populate('manager', 'name')
  res.status(201).json(serialize(user))
})

// Edit name / role / manager / active flag, or reset the password.
router.patch('/users/:id', async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid user id' })

  const user = await User.findById(id).select('+password')
  if (!user) return res.status(404).json({ message: 'User not found' })

  const { name, role, isActive, manager, password } = req.body || {}
  const isSelf = String(user._id) === String(req.user._id)

  if (name !== undefined) {
    if (!String(name).trim()) return res.status(400).json({ message: 'Name cannot be empty' })
    user.name = String(name).trim()
  }

  if (role !== undefined) {
    if (!ROLES.includes(role)) return res.status(400).json({ message: 'Role must be user or admin' })
    if (isSelf && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role' })
    }
    user.role = role
  }

  if (isActive !== undefined) {
    if (isSelf && !isActive) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' })
    }
    user.isActive = Boolean(isActive)
  }

  if (manager !== undefined) {
    if (manager && String(manager) === String(user._id)) {
      return res.status(400).json({ message: 'A user cannot report to themselves' })
    }
    if (manager && (!validId(manager) || !(await User.exists({ _id: manager })))) {
      return res.status(400).json({ message: 'Selected manager does not exist' })
    }
    user.manager = manager || null
  }

  if (password !== undefined && password !== '') {
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' })
    }
    user.password = password // hashed by the model's pre-save hook
  }

  await user.save()
  await user.populate('manager', 'name')
  res.json(serialize(user))
})

// Delete a user and their tasks.
router.delete('/users/:id', async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid user id' })
  if (String(id) === String(req.user._id)) {
    return res.status(400).json({ message: 'You cannot delete your own account' })
  }

  const user = await User.findByIdAndDelete(id)
  if (!user) return res.status(404).json({ message: 'User not found' })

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
