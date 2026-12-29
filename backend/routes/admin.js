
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
import { isManager, canJoinTeam } from '../utils/managers.js'
import { workforceStats } from '../utils/workforceStats.js'
import { submitActionRequest, withPendingActions } from '../utils/actionRequests.js'
import upload from '../middleware/upload.js'
import uploadToCloudinary from '../utils/uploadToCloudinary.js'
import { loadHistory, lockFilledDetails, recordEdit, snapshotUser, stampDocuments, stampNewDocuments } from '../utils/editHistory.js'
import { EMAIL_RE, PROFILE_SECTIONS, escapeRegex, generateEmployeeId, populateUser, populatedUsers, serialize, validId, createUserWithEmployeeId } from '../utils/employees.js'

const router = Router()

router.use(protect, adminOnly)

// Admins manage accounts and access. Employee records (payroll, documents,
// onboarding...) live in the separate HR panel: see routes/hr.js.
const ROLES = ['user', 'hr', 'admin']

// Overview numbers for the admin dashboard.
router.get('/stats', async (req, res, next) => {
  try {
    res.json(await workforceStats())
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


router.get('/next-employee-id', async (req, res, next) => {
  try {
    const employmentType = req.query.employmentType
    res.json({ employeeId: await generateEmployeeId(employmentType) })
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
    res.json(await loadHistory(id))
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

    // const employeeId = String(hrData.employeeId || '').trim() || await generateEmployeeId()

    const doc = {
      name: name.trim(),
      email: normalizedEmail,
      password,
      role,
      manager: manager || null,
    }
    if (hrData.avatar !== undefined) doc.avatar = hrData.avatar
    for (const key of PROFILE_SECTIONS) {
      if (hrData[key] !== undefined) doc[key] = hrData[key]
    }
    if (doc.responsibilities) doc.responsibilities = { ...doc.responsibilities, assignedBrands: [] }
    if (doc.documents) doc.documents = stampNewDocuments(doc.documents, req.user)

    const user = await createUserWithEmployeeId(doc)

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
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    const beforeEdit = snapshotUser(user)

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
    } = lockFilledDetails(beforeEdit, req.body || {})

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
        user.set(key, key === 'responsibilities'
          ? { ...sections[key], assignedBrands: [...(user.responsibilities?.assignedBrands || [])] }
          : sections[key])
      }
    }

    stampDocuments(user, beforeEdit.documents, req.user)
    await user.save()
    await recordEdit({ before: beforeEdit, user, actor: req.user })
    await populateUser(user)

    res.json(serialize(user))
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'That employee ID or email is already in use' })
    }
    next(error)
  }
})

// A manager's team is everyone whose Reporting Manager is that manager. This sets the whole team at once.
router.put('/users/:id/team', async (req, res, next) => {
  try {
    const { id } = req.params
    const { userIds } = req.body || {}
    if (!validId(id) || !Array.isArray(userIds) || !userIds.every(validId)) {
      return res.status(400).json({ message: 'Invalid manager or members' })
    }
    const manager = await User.findById(id)
    if (!isManager(manager)) {
      return res.status(400).json({ message: 'Members can only be assigned to a department manager' })
    }

    const wanted = new Set(userIds.map(String).filter((userId) => userId !== String(manager._id)))
    const found = await User.find({
      $or: [{ _id: { $in: [...wanted] } }, { 'employment.reportingManager': manager._id }, { manager: manager._id }],
    })
    const outsider = found.find((u) => wanted.has(String(u._id)) && !canJoinTeam(u, manager))
    if (outsider) {
      return res.status(400).json({ message: `${outsider.name} does not have a ${manager.employment.department} job title, so cannot be in this team` })
    }
    // People who cannot be in a team keep their Reporting Manager as it is.
    for (const user of found.filter((u) => canJoinTeam(u, manager))) {
      const next = wanted.has(String(user._id)) ? manager._id : null
      const before = snapshotUser(user)
      user.set('employment.reportingManager', next)
      user.set('manager', next)
      // updateOne so that an unrelated problem in an old record does not block the assignment.
      await User.updateOne({ _id: user._id }, { $set: { 'employment.reportingManager': next, manager: next } })
      await recordEdit({ before, user, actor: req.user })
    }
    res.json({ members: wanted.size })
  } catch (error) {
    next(error)
  }
})

// Upload employee photo or HR documents.
/*router.post('/upload', upload.single('file'), async (req, res, next) => {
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
})*/
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a valid file' })
    }
    if (!req.file.size) {
      return res.status(400).json({ message: 'Uploaded file is empty' })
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
