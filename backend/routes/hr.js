import { Router } from 'express'
import User from '../models/User.js'
import { protect, hrAccess } from '../middleware/auth.js'
import upload from '../middleware/upload.js'
import uploadToCloudinary from '../utils/uploadToCloudinary.js'
import {
  EMAIL_RE,
  PROFILE_SECTIONS,
  generateEmployeeId,
  populateUser,
  populatedUsers,
  serialize,
  validId,
} from '../utils/employees.js'

// HR panel API, mounted at /api/hr.
//
// HR owns employee records: onboarding, profile, payroll, documents, probation.
// HR does NOT own access control, so by design it cannot:
//   - choose or change anyone's role (new accounts are always plain employees)
//   - change an existing password (admins do that from the Users page)
//   - activate/deactivate or delete accounts
//   - modify admin accounts
const router = Router()

router.use(protect, hrAccess)

const isAdmin = (req) => req.user.role === 'admin'

const isDuplicateKey = (error) => error?.code === 11000

async function checkManager(manager, selfId = null) {
  if (!manager) return null
  if (!validId(manager) || !(await User.exists({ _id: manager }))) {
    return 'Selected manager does not exist'
  }
  if (selfId && String(manager) === String(selfId)) {
    return 'An employee cannot report to themselves'
  }
  return null
}

// Everyone's employee record (admins included, read-only for non-admins).
router.get('/users', async (req, res, next) => {
  try {
    const users = await populatedUsers()
    res.json(users.map(serialize))
  } catch (error) {
    next(error)
  }
})

// Onboard an employee. The account is always created with the plain `user` role.
router.post('/users', async (req, res, next) => {
  try {
    const body = req.body || {}
    const { name, email, password, manager = null } = body

    if (!String(name || '').trim() || !String(email || '').trim() || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' })
    }
    if (!EMAIL_RE.test(String(email).trim())) {
      return res.status(400).json({ message: 'Enter a valid email address' })
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' })
    }

    const managerError = await checkManager(manager)
    if (managerError) return res.status(400).json({ message: managerError })

    const normalizedEmail = String(email).trim().toLowerCase()
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'A user with this email already exists' })
    }

    // Whitelist: never spread the request body into the document.
    const doc = {
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      role: 'user',
      manager: manager || null,
      employeeId: String(body.employeeId || '').trim() || (await generateEmployeeId()),
    }
    if (body.avatar !== undefined) doc.avatar = body.avatar
    for (const key of PROFILE_SECTIONS) {
      if (body[key] !== undefined) doc[key] = body[key]
    }

    const user = await User.create(doc)
    await populateUser(user)
    res.status(201).json(serialize(user))
  } catch (error) {
    if (isDuplicateKey(error)) {
      return res.status(409).json({ message: 'That employee ID or email is already in use' })
    }
    next(error)
  }
})

// Update an employee's record.
router.patch('/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!validId(id)) return res.status(400).json({ message: 'Invalid user id' })

    const user = await User.findById(id)
    if (!user) return res.status(404).json({ message: 'User not found' })

    if (user.role === 'admin' && !isAdmin(req)) {
      return res.status(403).json({ message: 'Only an administrator can change admin accounts' })
    }

    const body = req.body || {}

    if (body.password) {
      return res.status(403).json({
        message: 'Passwords can only be changed by an administrator',
      })
    }

    if (body.name !== undefined) {
      if (!String(body.name).trim()) {
        return res.status(400).json({ message: 'Name cannot be empty' })
      }
      user.name = String(body.name).trim()
    }

    if (body.email !== undefined) {
      const normalizedEmail = String(body.email).trim().toLowerCase()
      if (!EMAIL_RE.test(normalizedEmail)) {
        return res.status(400).json({ message: 'Enter a valid email address' })
      }
      const taken = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } })
      if (taken) {
        return res.status(409).json({ message: 'A user with this email already exists' })
      }
      user.email = normalizedEmail
    }

    if (body.manager !== undefined) {
      const managerError = await checkManager(body.manager, user._id)
      if (managerError) return res.status(400).json({ message: managerError })
      user.manager = body.manager || null
    }

    if (body.employeeId !== undefined) user.employeeId = String(body.employeeId).trim() || user.employeeId
    if (body.avatar !== undefined) user.avatar = body.avatar

    for (const key of PROFILE_SECTIONS) {
      if (body[key] !== undefined) user.set(key, body[key])
    }

    await user.save()
    await populateUser(user)
    res.json(serialize(user))
  } catch (error) {
    if (isDuplicateKey(error)) {
      return res.status(409).json({ message: 'That employee ID or email is already in use' })
    }
    next(error)
  }
})

// Upload an employee photo or HR document.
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

export default router
