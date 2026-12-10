import { Router } from 'express'
import User from '../models/User.js'
import Task from '../models/Task.js'
import Session from '../models/Session.js'
import { protectAllowSuper, superAdminOnly } from '../middleware/auth.js'
import { isSuperAdminEmail } from '../utils/superAdmin.js'
import { EMAIL_RE, escapeRegex, generateEmployeeId, validId } from '../utils/employees.js'

const router = Router()
router.use(protectAllowSuper, superAdminOnly)

const bad = (message, status = 400) => Object.assign(new Error(message), { status })

const adminView = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  employeeId: u.employeeId || '',
  isActive: u.isActive !== false,
  createdAt: u.createdAt,
})

function checkPassword(value) {
  const pw = String(value || '')
  if (pw.length < 8) throw bad('Password must be at least 8 characters')
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) throw bad('Password must include a letter and a number')
  return pw
}

// Only accounts that really are admins can be changed from here.
async function findAdmin(id) {
  if (!validId(id)) throw bad('Invalid admin id')
  const user = await User.findOne({ _id: id, role: 'admin' }).select('+password')
  if (!user) throw bad('Admin not found', 404)
  return user
}

// Numbers for the top of the panel.
router.get('/overview', async (req, res, next) => {
  try {
    const [total, admins, hr, staff, inactive, tasks] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ role: 'hr' }),
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ isActive: false }),
      Task.countDocuments(),
    ])
    res.json({ total, admins, hr, staff, inactive, tasks })
  } catch (err) {
    next(err)
  }
})

router.get('/admins', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim()
    const filter = { role: 'admin' }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i')
      filter.$or = [{ name: rx }, { email: rx }]
    }
    const admins = await User.find(filter).sort({ createdAt: -1 })
    res.json(admins.map(adminView))
  } catch (err) {
    next(err)
  }
})

router.post('/admins', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {}
    if (!String(name || '').trim() || !String(email || '').trim() || !password) {
      throw bad('Name, email and password are required')
    }
    const cleanEmail = String(email).trim().toLowerCase()
    if (!EMAIL_RE.test(cleanEmail)) throw bad('Enter a valid email address')
    const pw = checkPassword(password)
    if (isSuperAdminEmail(cleanEmail) || (await User.findOne({ email: cleanEmail }))) {
      throw bad('A user with this email already exists', 409)
    }
    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      password: pw,
      role: 'admin',
      employeeId: await generateEmployeeId(),
    })
    res.status(201).json(adminView(user))
  } catch (err) {
    if (err?.code === 11000) return next(bad('That email or employee ID is already in use', 409))
    next(err)
  }
})

// Rename, activate / deactivate, or reset the password of an admin.
router.patch('/admins/:id', async (req, res, next) => {
  try {
    const user = await findAdmin(req.params.id)
    const { name, isActive, password } = req.body || {}

    if (name !== undefined) {
      if (!String(name).trim()) throw bad('Name cannot be empty')
      user.name = String(name).trim()
    }
    if (isActive !== undefined) user.isActive = Boolean(isActive)
    if (password) user.password = checkPassword(password)

    await user.save()
    // A reset password or a deactivation signs the admin out everywhere.
    if (password || isActive === false) {
      await Session.updateMany({ user: user._id, logoutAt: null }, { $set: { logoutAt: new Date() } })
    }
    res.json(adminView(user))
  } catch (err) {
    next(err)
  }
})

// Delete an admin and everything tied to the account (same clean-up as the admin panel).
router.delete('/admins/:id', async (req, res, next) => {
  try {
    const user = await findAdmin(req.params.id)
    const id = user._id
    await User.deleteOne({ _id: id })
    await Promise.all([
      Task.deleteMany({ assignedTo: id }),
      Session.deleteMany({ user: id }),
      User.updateMany({ manager: id }, { $set: { manager: null } }),
      User.updateMany({ 'employment.reportingManager': id }, { $set: { 'employment.reportingManager': null } }),
      User.updateMany({ 'employment.functionalManager': id }, { $set: { 'employment.functionalManager': null } }),
    ])
    res.json({ message: 'Admin deleted' })
  } catch (err) {
    next(err)
  }
})

export default router
