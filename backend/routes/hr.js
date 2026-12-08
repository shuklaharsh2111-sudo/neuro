import { Router } from 'express'
import User from '../models/User.js'
import Session from '../models/Session.js'
import { protect, hrAccess } from '../middleware/auth.js'
import upload from '../middleware/upload.js'
import uploadToCloudinary from '../utils/uploadToCloudinary.js'
import { lateAfter, localParts, windowFor } from '../utils/attendanceTime.js'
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

const ONLINE_WINDOW_MS = 5 * 60 * 1000 // no activity for 5 min => not online
const DAY_MS = 24 * 60 * 60 * 1000
const ACTIVE_EMPLOYEES = { isActive: { $ne: false } }

// Shift a YYYY-MM-DD key by whole days (calendar math, no timezone drift).
const shiftDay = (dayKey, offset) => {
  const [y, m, d] = dayKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + offset * DAY_MS).toISOString().slice(0, 10)
}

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

// Headcount and today's attendance for the HR dashboard.
router.get('/dashboard', async (req, res, next) => {
  try {
    const now = new Date()
    const nowMs = now.getTime()
    const today = localParts(now).dayKey
    const late = lateAfter()
    const trendDays = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6))
    const joinedSince = new Date(nowMs - 30 * DAY_MS)

    const [users, sessions] = await Promise.all([
      User.find(ACTIVE_EMPLOYEES)
        .select('name role avatar createdAt employment.joiningDate')
        .sort({ name: 1 }),
      Session.find({ loginAt: windowFor(trendDays[0], today) }).sort({ loginAt: 1 }),
    ])

    const byUser = new Map()
    for (const session of sessions) {
      const key = String(session.user)
      if (!byUser.has(key)) byUser.set(key, [])
      byUser.get(key).push(session)
    }

    const trendCounts = new Map(trendDays.map((day) => [day, new Set()]))
    const roleCounts = {}
    const presentToday = []
    const absentToday = []
    const newJoiners = []
    let onlineNow = 0
    let lateToday = 0

    for (const user of users) {
      roleCounts[user.role] = (roleCounts[user.role] || 0) + 1

      const list = byUser.get(String(user._id)) || []
      let firstLogin = null
      let online = false
      let loggedInToday = false

      for (const session of list) {
        const dayKey = localParts(session.loginAt).dayKey
        if (trendCounts.has(dayKey)) trendCounts.get(dayKey).add(String(user._id))
        if (dayKey !== today) continue

        loggedInToday = true
        if (!firstLogin || session.loginAt < firstLogin) firstLogin = session.loginAt

        const active =
          !session.logoutAt &&
          nowMs - new Date(session.lastSeenAt).getTime() <= ONLINE_WINDOW_MS
        if (active) online = true
      }

      const person = {
        id: user._id,
        name: user.name,
        role: user.role,
        profileImage: user.avatar || '',
      }

      if (loggedInToday) {
        const isLate = firstLogin && localParts(firstLogin).minutes > late.minutes
        if (online) onlineNow += 1
        if (isLate) lateToday += 1
        presentToday.push({ ...person, firstLogin, online, late: Boolean(isLate) })
      } else {
        absentToday.push(person)
      }

      // Joining date is the real one when HR has filled it in; otherwise the
      // day the account was created is the best signal we have.
      const joinedAt = user.employment?.joiningDate || user.createdAt
      if (joinedAt && joinedAt >= joinedSince && joinedAt <= now) {
        newJoiners.push({ ...person, joinedAt })
      }
    }

    presentToday.sort((a, b) => new Date(a.firstLogin) - new Date(b.firstLogin))
    newJoiners.sort((a, b) => new Date(b.joinedAt) - new Date(a.joinedAt))

    const totalEmployees = users.length
    const presentCount = presentToday.length

    res.json({
      summary: {
        totalEmployees,
        newThisMonth: newJoiners.length,
        presentToday: presentCount,
        absentToday: absentToday.length,
        onlineNow,
        lateToday,
        attendanceRate: totalEmployees
          ? Math.round((presentCount / totalEmployees) * 100)
          : 0,
      },
      trend: trendDays.map((date) => ({ date, present: trendCounts.get(date).size })),
      roleCounts,
      presentToday,
      absentToday,
      newJoiners,
      lateAfter: late.label,
    })
  } catch (error) {
    next(error)
  }
})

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
