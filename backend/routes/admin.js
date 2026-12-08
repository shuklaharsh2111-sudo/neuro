import { Router } from 'express'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Task from '../models/Task.js'
<<<<<<< HEAD
import Session from '../models/Session.js'
import attendanceRoutes from './adminAttendance.js'
=======
<<<<<<< HEAD
import Attendance, { ATTENDANCE_STATUSES } from '../models/Attendance.js'
=======
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70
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
<<<<<<< HEAD
    Session.deleteMany({ user: id }),
=======
<<<<<<< HEAD
    Attendance.deleteMany({ user: id }),
=======
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70
    User.updateMany({ manager: id }, { $set: { manager: null } }),
  ])
  res.json({ message: 'User deleted' })
})

<<<<<<< HEAD
// Login-based attendance (today / history / monthly)
router.use('/attendance', attendanceRoutes)

=======
<<<<<<< HEAD
// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

// "2026-02-30" matches the regex but is not a real day.
function isRealDate(str) {
  if (!DATE_RE.test(str)) return false
  const [y, m, d] = str.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

const serializeRecord = (r) =>
  r && {
    status: r.status,
    checkIn: r.checkIn || '',
    checkOut: r.checkOut || '',
    note: r.note || '',
  }

const activeUsers = () => ({ isActive: { $ne: false } })

// All active users with their attendance for one day (?date=YYYY-MM-DD).
router.get('/attendance', async (req, res) => {
  const { date } = req.query
  if (!isRealDate(String(date))) {
    return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD' })
  }

  const [users, records] = await Promise.all([
    User.find(activeUsers()).select('name email role').sort({ name: 1 }),
    Attendance.find({ date }),
  ])
  const byUser = new Map(records.map((r) => [String(r.user), r]))

  const summary = { present: 0, late: 0, 'half-day': 0, absent: 0, leave: 0, unmarked: 0 }
  const rows = users.map((u) => {
    const rec = byUser.get(String(u._id))
    if (rec) summary[rec.status] += 1
    else summary.unmarked += 1
    return {
      user: { id: u._id, name: u.name, email: u.email, role: u.role },
      record: serializeRecord(rec) || null,
    }
  })

  res.json({ date, summary, rows })
})

// Create or update one user's record for one day.
router.put('/attendance', async (req, res) => {
  const { userId, date, status, checkIn = '', checkOut = '', note = '' } = req.body || {}

  if (!validId(userId)) return res.status(400).json({ message: 'Invalid user' })
  if (!isRealDate(String(date))) {
    return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD' })
  }
  if (!ATTENDANCE_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${ATTENDANCE_STATUSES.join(', ')}` })
  }
  if (!(await User.exists({ _id: userId }))) {
    return res.status(404).json({ message: 'User not found' })
  }

  // Times only make sense when the person actually worked.
  const worked = ['present', 'late', 'half-day'].includes(status)
  const inTime = worked ? String(checkIn || '') : ''
  const outTime = worked ? String(checkOut || '') : ''
  if ((inTime && !TIME_RE.test(inTime)) || (outTime && !TIME_RE.test(outTime))) {
    return res.status(400).json({ message: 'Times must be in HH:MM format' })
  }
  if (inTime && outTime && outTime <= inTime) {
    return res.status(400).json({ message: 'Check-out must be after check-in' })
  }
  if (String(note).length > 300) {
    return res.status(400).json({ message: 'Note must be 300 characters or fewer' })
  }

  const record = await Attendance.findOneAndUpdate(
    { user: userId, date },
    {
      $set: {
        status,
        checkIn: inTime,
        checkOut: outTime,
        note: String(note).trim(),
        markedBy: req.user._id,
      },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  )
  res.json({ userId, date, record: serializeRecord(record) })
})

// Mark everyone who has no record yet for the day (never overwrites existing ones).
router.post('/attendance/bulk', async (req, res) => {
  const { date, status = 'present' } = req.body || {}
  if (!isRealDate(String(date))) {
    return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD' })
  }
  if (!ATTENDANCE_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' })
  }

  const users = await User.find(activeUsers()).select('_id')
  if (users.length === 0) return res.json({ created: 0 })

  const result = await Attendance.bulkWrite(
    users.map((u) => ({
      updateOne: {
        filter: { user: u._id, date },
        update: { $setOnInsert: { user: u._id, date, status, markedBy: req.user._id } },
        upsert: true,
      },
    }))
  )
  res.json({ created: result.upsertedCount })
})

// Monthly totals per user (?month=YYYY-MM).
router.get('/attendance/report', async (req, res) => {
  const { month } = req.query
  if (!MONTH_RE.test(String(month))) {
    return res.status(400).json({ message: 'month must be YYYY-MM' })
  }

  const [users, records] = await Promise.all([
    User.find(activeUsers()).select('name email').sort({ name: 1 }),
    Attendance.find({ date: { $regex: `^${month}-` } }),
  ])

  const counts = new Map()
  for (const r of records) {
    const key = String(r.user)
    if (!counts.has(key)) {
      counts.set(key, { present: 0, late: 0, 'half-day': 0, absent: 0, leave: 0 })
    }
    counts.get(key)[r.status] += 1
  }

  const rows = users.map((u) => {
    const c = counts.get(String(u._id)) || { present: 0, late: 0, 'half-day': 0, absent: 0, leave: 0 }
    // Leave is excluded: approved time off shouldn't hurt the percentage.
    const workingDays = c.present + c.late + c['half-day'] + c.absent
    const attended = c.present + c.late + c['half-day'] * 0.5
    return {
      user: { id: u._id, name: u.name, email: u.email },
      ...c,
      halfDay: c['half-day'],
      percentage: workingDays ? Math.round((attended / workingDays) * 100) : null,
    }
  })

  res.json({ month, rows })
})

=======
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70
export default router
