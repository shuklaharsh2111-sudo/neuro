import { Router } from 'express'
import User from '../models/User.js'
import Session from '../models/Session.js'
import { protect, hrAccess } from '../middleware/auth.js'
import upload from '../middleware/upload.js'
import { isSuperAdminEmail } from '../utils/superAdmin.js'
import { workforceStats } from '../utils/workforceStats.js'
import uploadToCloudinary from '../utils/uploadToCloudinary.js'
import recruitmentRoutes from './recruitment.js'
import roleSkillRoutes from './roleSkills.js'
import attendanceRoutes from './adminAttendance.js'
import { halfDayAfter, lateAfter, localParts, monthDays, windowFor } from '../utils/attendanceTime.js'
import { isWeeklyOff } from '../utils/weeklyOff.js'
import { submitActionRequest, withPendingActions } from '../utils/actionRequests.js'
import { loadHistory, lockFilledDetails, recordEdit, snapshotUser, stampDocuments, stampNewDocuments } from '../utils/editHistory.js'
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
// Recruitment: candidates read from resumes (Python reader) and the base skills they are scored against.
router.use('/recruitment', recruitmentRoutes)
router.use('/attendance', attendanceRoutes)
router.use('/role-skills', roleSkillRoutes)
const isAdmin = (req) => req.user.role === 'admin'
const isDuplicateKey = (error) => error?.code === 11000
const ONLINE_WINDOW_MS = 5 * 60 * 1000 // no activity for 5 min => not online
const DAY_MS = 24 * 60 * 60 * 1000
const ACTIVE_EMPLOYEES = { isActive: { $ne: false } }
const BIRTHDAY_WINDOW_DAYS = 30 // "close" = the next 30 days
// Shift a YYYY-MM-DD key by whole days (calendar math, no timezone drift).
const shiftDay = (dayKey, offset) => {
  const [y, m, d] = dayKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + offset * DAY_MS).toISOString().slice(0, 10)
}
const isLeapYear = (year) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
// Next calendar occurrence of a birthday from `today` (YYYY-MM-DD).
// Feb 29 is observed on Feb 28 in non-leap years.
function nextBirthday(dob, today) {
  if (!dob) return null
  const date = new Date(dob)
  if (Number.isNaN(date.getTime())) return null
  const month = date.getUTCMonth()
  const day = date.getUTCDate()
  const birthYear = date.getUTCFullYear()
  const [todayYear, todayMonth, todayDate] = today.split('-').map(Number)
  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDate)
  const occurrenceOf = (year) => {
    const dd = month === 1 && day === 29 && !isLeapYear(year) ? 28 : day
    return Date.UTC(year, month, dd)
  }
  let occurrence = occurrenceOf(todayYear)
  if (occurrence < todayUtc) occurrence = occurrenceOf(todayYear + 1)
  const birthday = new Date(occurrence).toISOString().slice(0, 10)
  const daysUntil = Math.round((occurrence - todayUtc) / DAY_MS)
  const age = birthYear > 1900 ? Number(birthday.slice(0, 4)) - birthYear : null
  return { birthday, daysUntil, age }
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
    const half = halfDayAfter()
    const trendDays = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6))
    const month = today.slice(0, 7)
    const monthDayKeys = monthDays(month)
    const joinedSince = new Date(nowMs - 30 * DAY_MS)
    // One session query covers both the 7-day trend and this month's attendance.
    const sessionsFrom = [monthDayKeys[0], trendDays[0]].sort()[0]
    const [users, sessions, firstEver] = await Promise.all([
      User.find(ACTIVE_EMPLOYEES)
        .select('name role avatar createdAt employment.joiningDate personal.dob verification.status documents.category')
        .sort({ name: 1 }),
      Session.find({ loginAt: windowFor(sessionsFrom, today) }).sort({ loginAt: 1 }),
      Session.findOne().sort({ loginAt: 1 }).select('loginAt'),
    ])
    // Days before tracking existed cannot be judged, so never count them as absent.
    const trackingStart = firstEver ? localParts(firstEver.loginAt).dayKey : today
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
    const birthdays = []
    const docCounts = { Verified: 0, Pending: 0, 'In Progress': 0, Rejected: 0 }
    const docsToVerify = []
    const monthlyAttendance = {}
    let onlineNow = 0
    let lateToday = 0
    for (const user of users) {
      roleCounts[user.role] = (roleCounts[user.role] || 0) + 1
      const list = byUser.get(String(user._id)) || []
      const firstByDay = new Map() // dayKey -> earliest login minute of that day
      let firstLogin = null
      let online = false
      let loggedInToday = false
      for (const session of list) {
        const dayKey = localParts(session.loginAt).dayKey
        if (trendCounts.has(dayKey)) trendCounts.get(dayKey).add(String(user._id))
        if (dayKey.startsWith(`${month}-`)) {
          const mins = localParts(session.loginAt).minutes
          if (!firstByDay.has(dayKey) || mins < firstByDay.get(dayKey)) firstByDay.set(dayKey, mins)
        }
        if (dayKey !== today) continue
        loggedInToday = true
        if (!firstLogin || session.loginAt < firstLogin) firstLogin = session.loginAt
        const active =
          !session.logoutAt &&
          nowMs - new Date(session.lastSeenAt).getTime() <= ONLINE_WINDOW_MS
        if (active) online = true
      }
      // Same rule as the admin Users table: weekly-off days and days before the account
      // (or attendance tracking) existed are not counted as working days.
      const joinedKey = user.createdAt ? localParts(user.createdAt).dayKey : today
      const startDay = [joinedKey, trackingStart].sort().pop()
      let presentMonth = 0
      let totalMonth = 0
      for (const dayKey of monthDayKeys) {
        if (dayKey > today || isWeeklyOff(dayKey) || dayKey < startDay) continue
        totalMonth += 1
        if (firstByDay.has(dayKey)) {
          // login at/after the half-day cut-off (12:00 PM) counts as 0.5
          presentMonth += firstByDay.get(dayKey) >= half.minutes ? 0.5 : 1
        }
      }
      monthlyAttendance[String(user._id)] = { present: presentMonth, total: totalMonth }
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
      // Document verification: how many are done, and who is still waiting.
      const docStatus = user.verification?.status || 'Pending'
      docCounts[docStatus] = (docCounts[docStatus] || 0) + 1
      if (docStatus !== 'Verified') {
        docsToVerify.push({ ...person, status: docStatus, uploaded: user.documents?.length || 0 })
      }
      // Birthdays coming up in the next few weeks (today included).
      const upcoming = nextBirthday(user.personal?.dob, today)
      if (upcoming && upcoming.daysUntil <= BIRTHDAY_WINDOW_DAYS) {
        birthdays.push({ ...person, ...upcoming })
      }
    }
    presentToday.sort((a, b) => new Date(a.firstLogin) - new Date(b.firstLogin))
    newJoiners.sort((a, b) => new Date(b.joinedAt) - new Date(a.joinedAt))
    const docOrder = { Rejected: 0, Pending: 1, 'In Progress': 2 }
    docsToVerify.sort((a, b) => (docOrder[a.status] ?? 3) - (docOrder[b.status] ?? 3) || a.name.localeCompare(b.name))
    birthdays.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name))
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
      birthdays,
      documents: { counts: docCounts, toVerify: docsToVerify },
      monthlyAttendance,
      lateAfter: late.label,
    })
  } catch (error) {
    next(error)
  }
})
// Headcount overview for the Workforce page (same numbers as the Admin panel).
router.get('/stats', async (req, res, next) => {
  try {
    res.json(await workforceStats())
  } catch (error) {
    next(error)
  }
})
// Everyone's employee record (admins included, read-only for non-admins).
router.get('/users', async (req, res, next) => {
  try {
    const users = await populatedUsers()
    res.json(await withPendingActions(users.map(serialize)))
  } catch (error) {
    next(error)
  }
})
router.get('/next-employee-id', async (req, res, next) => {
  try {
    res.json({ employeeId: await generateEmployeeId() })
  } catch (error) {
    next(error)
  }
})
router.post('/users/:id/action-request', async (req, res, next) => {
  try {
    const { action, reason } = req.body || {}
    const request = await submitActionRequest({
      targetId: req.params.id,
      action,
      reason,
      requester: req.user,
    })
    res.status(201).json({ message: 'Action request sent to Super Admin for approval', request })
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
    if (isSuperAdminEmail(normalizedEmail) || (await User.findOne({ email: normalizedEmail }))) {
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
    if (doc.responsibilities) doc.responsibilities = { ...doc.responsibilities, assignedBrands: [] }
    if (doc.documents) doc.documents = stampNewDocuments(doc.documents, req.user)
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
    const beforeEdit = snapshotUser(user)
    const body = lockFilledDetails(beforeEdit, req.body || {})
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
      if (body[key] === undefined) continue
      user.set(key, key === 'responsibilities'
        ? { ...body[key], assignedBrands: [...(user.responsibilities?.assignedBrands || [])] }
        : body[key])
    }
    stampDocuments(user, beforeEdit.documents, req.user)
    await user.save()
    await recordEdit({ before: beforeEdit, user, actor: req.user })
    await populateUser(user)
    res.json(serialize(user))
  } catch (error) {
    if (isDuplicateKey(error)) {
      return res.status(409).json({ message: 'That employee ID or email is already in use' })
    }
    next(error)
  }
})
// Who changed an employee's record, when, and what changed (same trail the Admin panel shows).
router.get('/users/:id/edit-history', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!validId(id)) return res.status(400).json({ message: 'Invalid user id' })
    if (!(await User.exists({ _id: id }))) return res.status(404).json({ message: 'User not found' })
    res.json(await loadHistory(id))
  } catch (error) {
    next(error)
  }
})
// Upload an employee photo or HR document.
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

export default router
