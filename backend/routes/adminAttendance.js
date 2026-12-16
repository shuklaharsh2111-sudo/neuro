import { Router } from 'express'
import User from '../models/User.js'
import Session from '../models/Session.js'
import Leave from '../models/Leave.js'
import Task from '../models/Task.js'
import presenceRoutes from './adminPresence.js'
import mongoose from 'mongoose'
import { isWeeklyOff } from '../utils/weeklyOff.js'
import {
  MONTH_RE,
  halfDayAfter,
  isRealDate,
  lateAfter,
  localParts,
  monthDays,
  timeZone,
  windowFor,
} from '../utils/attendanceTime.js'

// Mounted under /api/admin/attendance (admins) and /api/hr/attendance (HR + admins);
// the role check happens where it is mounted.
const router = Router()

// Who is online right now; the "Present today" tab on the Attendance page reads this.
router.use('/presence', presenceRoutes)

const ROLES = ['user', 'hr', 'admin']
const ONLINE_WINDOW_MS = 5 * 60 * 1000 // no activity for 5 min => not online

// Open sessions that stopped pinging are treated as ended at their last activity.
function sessionState(s, nowMs) {
  const open = !s.logoutAt
  const active = open && nowMs - new Date(s.lastSeenAt).getTime() <= ONLINE_WINDOW_MS
  const endedAt = s.logoutAt || (active ? null : s.lastSeenAt)
  return { active, endedAt: endedAt ? new Date(endedAt) : null }
}

// Working time = time spent logged in. Sessions on the same day are merged:
// overlapping sessions (two tabs/devices) count once, and the gap between a
// logout and the next login is not counted.
function workedMinutes(intervals) {
  const sorted = intervals
    .map(([start, end]) => [new Date(start).getTime(), new Date(end).getTime()])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0])
  let total = 0
  let curStart = null
  let curEnd = null
  for (const [start, end] of sorted) {
    if (curEnd === null || start > curEnd) {
      if (curEnd !== null) total += curEnd - curStart
      curStart = start
      curEnd = end
    } else if (end > curEnd) {
      curEnd = end
    }
  }
  if (curEnd !== null) total += curEnd - curStart
  return Math.round(total / 60000)
}

function parseRole(req, res) {
  const { role } = req.query
  if (role && !ROLES.includes(String(role))) {
    res.status(400).json({ message: 'Invalid role' })
    return null
  }
  return role ? { role: String(role) } : {}
}

const activeUsers = { isActive: { $ne: false } }

// 'YYYY-MM-DD' -> the next calendar day.
const nextDay = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + 1))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

// Fields every attendance row shows next to the name.
const PROFILE_FIELDS = 'employeeId employment.department employment.designation'
const profileOf = (u) => ({
  employeeId: u.employeeId || '',
  designation: u.employment?.designation || '',
  department: u.employment?.department || '',
})

// Live view of today: who is online, signed out, late or not in yet.
router.get('/today', async (req, res) => {
  const now = new Date()
  const nowMs = now.getTime()
  const today = localParts(now).dayKey
  const late = lateAfter()
  const half = halfDayAfter()

  const [users, sessions] = await Promise.all([
    User.find(activeUsers).select(`name email role ${PROFILE_FIELDS}`).sort({ name: 1 }),
    Session.find({ loginAt: windowFor(today, today) }),
  ])

  // Leave requests that cover today, split into full-day and half-day, each by status.
  const leaves = await Leave.find({
    employee: { $in: users.map((u) => u._id) },
    fromDate: { $lte: today },
    toDate: { $gte: today },
  }).select('dayType status leaveType')

  const tally = (type) => {
    const list = leaves.filter((l) => (l.dayType || 'full') === type)
    return {
      total: list.length,
      approved: list.filter((l) => l.status === 'approved').length,
      rejected: list.filter((l) => l.status === 'rejected').length,
    }
  }

  // Full-day leave covering today, by kind: approved sick, approved paid (privileged),
  // and unapproved (still pending or rejected). Shown under "Workforce Absent".
  const fullDay = leaves.filter((l) => (l.dayType || 'full') === 'full')
  const approvedOfType = (type) =>
    fullDay.filter((l) => l.status === 'approved' && (l.leaveType || 'paid_sick') === type).length
  const absentLeave = {
    sick: approvedOfType('paid_sick'),
    paid: approvedOfType('privileged'),
    unapproved: fullDay.filter((l) => l.status !== 'approved').length,
  }

  const byUser = new Map()
  for (const s of sessions) {
    if (localParts(s.loginAt).dayKey !== today) continue
    const key = String(s.user)
    if (!byUser.has(key)) byUser.set(key, [])
    byUser.get(key).push(s)
  }

  const people = users.map((u) => {
    const list = (byUser.get(String(u._id)) || []).sort((a, b) => a.loginAt - b.loginAt)
    let online = false
    let lastOut = null
    const intervals = []
    for (const s of list) {
      const { active, endedAt } = sessionState(s, nowMs)
      if (active) online = true
      if (endedAt && (!lastOut || endedAt > lastOut)) lastOut = endedAt
      intervals.push([s.loginAt, endedAt || now])
    }
    const total = workedMinutes(intervals)
    const first = list[0]?.loginAt || null
    return {
      id: u._id,
      ...profileOf(u),
      name: u.name,
      email: u.email,
      role: u.role,
      state: online ? 'online' : list.length ? 'left' : 'absent',
      late: !!first && localParts(first).minutes > late.minutes,
      halfDay: !!first && localParts(first).minutes >= half.minutes,
      sessions: list.length,
      first,
      lastOut: online ? null : lastOut,
      totalMinutes: total,
    }
  })

  res.json({
    date: today,
    timeZone: timeZone(),
    lateAfter: late.label,
    halfDayAfter: half.label,
    updatedAt: now,
    leave: { full: tally('full'), half: tally('half') },
    absentLeave,
    people,
  })
})

// Every login/logout on one day (?date=YYYY-MM-DD, optional ?role=).
router.get('/history', async (req, res) => {
  const { date } = req.query
  if (!isRealDate(String(date))) {
    return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD' })
  }
  const roleFilter = parseRole(req, res)
  if (!roleFilter) return

  const nowMs = Date.now()
  const sessions = await Session.find({ loginAt: windowFor(date, date) })
    .sort({ loginAt: 1 })
    .populate('user', `name email role ${PROFILE_FIELDS}`)

  const records = sessions
    .filter((s) => s.user && localParts(s.loginAt).dayKey === date)
    .filter((s) => !roleFilter.role || s.user.role === roleFilter.role)
    .map((s) => {
      const { active, endedAt } = sessionState(s, nowMs)
      return {
        id: s._id,
        userId: s.user._id,
        ...profileOf(s.user),
        name: s.user.name,
        email: s.user.email,
        role: s.user.role,
        loginAt: s.loginAt,
        logoutAt: s.logoutAt,
        endedAt,
        active,
        timedOut: !s.logoutAt && !active,
      }
    })

  // One entry per person: sessions of the same day merged into one working total.
  const merged = new Map()
  for (const r of records) {
    const key = String(r.userId)
    if (!merged.has(key)) {
      merged.set(key, {
        userId: r.userId,
        employeeId: r.employeeId,
        designation: r.designation,
        department: r.department,
        name: r.name,
        email: r.email,
        role: r.role,
        sessions: [],
      })
    }
    merged.get(key).sessions.push(r)
  }
  const people = [...merged.values()].map((p) => {
    const active = p.sessions.some((s) => s.active)
    let lastLogout = null
    for (const s of p.sessions) {
      if (s.endedAt && (!lastLogout || new Date(s.endedAt) > new Date(lastLogout))) lastLogout = s.endedAt
    }
    return {
      ...p,
      firstLogin: p.sessions[0].loginAt,
      lastLogout: active ? null : lastLogout,
      active,
      totalMinutes: workedMinutes(p.sessions.map((s) => [s.loginAt, s.endedAt || new Date()])),
    }
  })

  res.json({ date, timeZone: timeZone(), records, people })
})

// Attendance per person over a list of calendar days. Weekly-off days (see utils/weeklyOff.js) are excluded and days
// before a person (or tracking) existed are never counted as absent.
async function buildRows(days, roleFilter) {
  const now = new Date()
  const nowMs = now.getTime()
  const today = localParts(now).dayKey
  const half = halfDayAfter()
  const late = lateAfter()
  const inRange = new Set(days)

  const [users, sessions, firstEver] = await Promise.all([
    User.find({ ...activeUsers, ...roleFilter })
      .select(`name email role createdAt ${PROFILE_FIELDS}`)
      .sort({ name: 1 }),
    Session.find({ loginAt: windowFor(days[0], days[days.length - 1]) }),
    Session.findOne().sort({ loginAt: 1 }).select('loginAt'),
  ])

  const trackingStart = firstEver ? localParts(firstEver.loginAt).dayKey : today

  // Leave requests overlapping this period, per person (feeds the leave counts inside the badges).
  const leaveDocs = await Leave.find({
    employee: { $in: users.map((u) => u._id) },
    fromDate: { $lte: days[days.length - 1] },
    toDate: { $gte: days[0] },
  }).select('employee dayType status leaveType')
  const leavesByUser = new Map()
  for (const l of leaveDocs) {
    const key = String(l.employee)
    if (!leavesByUser.has(key)) leavesByUser.set(key, [])
    leavesByUser.get(key).push({ dayType: l.dayType || 'full', status: l.status, leaveType: l.leaveType || 'paid_sick' })
  }

  // userId -> dayKey -> sessions
  const byUser = new Map()
  for (const s of sessions) {
    const dayKey = localParts(s.loginAt).dayKey
    if (!inRange.has(dayKey)) continue
    const key = String(s.user)
    if (!byUser.has(key)) byUser.set(key, new Map())
    const perDay = byUser.get(key)
    if (!perDay.has(dayKey)) perDay.set(dayKey, [])
    perDay.get(dayKey).push(s)
  }

  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null)

  const rows = users.map((u) => {
    const perDay = byUser.get(String(u._id)) || new Map()
    const startDay = [localParts(u.createdAt).dayKey, trackingStart].sort().pop()

    const daily = []
    const loginMins = []
    const logoutMins = []

    for (const d of days) {
      if (d > today || isWeeklyOff(d)) continue
      const list = perDay.get(d)
      if (!list && d < startDay) continue

      if (!list) {
        daily.push({ date: d, status: 'absent', firstLogin: null, lastLogout: null, minutes: 0 })
        continue
      }
      list.sort((a, b) => a.loginAt - b.loginAt)
      const firstLogin = list[0].loginAt
      let lastLogout = null
      let stillActive = false
      for (const s of list) {
        const { active, endedAt } = sessionState(s, nowMs)
        if (active) stillActive = true
        if (endedAt && (!lastLogout || endedAt > lastLogout)) lastLogout = endedAt
      }
      if (stillActive) lastLogout = null

      const firstMinutes = localParts(firstLogin).minutes
      const minutes = workedMinutes(
        list.map((s) => [s.loginAt, sessionState(s, nowMs).endedAt || now])
      )
      loginMins.push(firstMinutes)
      if (lastLogout) logoutMins.push(localParts(lastLogout).minutes)
      // First login at/after the cut-off (12:00 PM) is only half a day.
      const status = firstMinutes >= half.minutes ? 'half' : 'present'
      daily.push({ date: d, status, firstLogin, lastLogout, minutes, late: firstMinutes > late.minutes })
    }

    const fullDays = daily.filter((x) => x.status === 'present').length
    const halfDays = daily.filter((x) => x.status === 'half').length
    const absentDays = daily.filter((x) => x.status === 'absent').length
    return {
      id: u._id,
      ...profileOf(u),
      name: u.name,
      email: u.email,
      role: u.role,
      login: avg(loginMins),
      logout: avg(logoutMins),
      fullDays,
      halfDays,
      workingDays: fullDays + halfDays * 0.5,
      absentDays,
      leaves: leavesByUser.get(String(u._id)) || [],
      daily,
    }
  })

  return { rows, halfDayAfter: half.label, lateAfter: late.label }
}

// Month overview per person (?month=YYYY-MM, optional ?role=). Weekly-off days are excluded.
router.get('/monthly', async (req, res) => {
  const { month } = req.query
  if (!MONTH_RE.test(String(month))) {
    return res.status(400).json({ message: 'month must be YYYY-MM' })
  }
  const roleFilter = parseRole(req, res)
  if (!roleFilter) return

  const { rows, halfDayAfter: halfLabel, lateAfter: lateLabel } = await buildRows(monthDays(month), roleFilter)
  res.json({ month, timeZone: timeZone(), halfDayAfter: halfLabel, lateAfter: lateLabel, rows })
})

// Any date range per person (?from=YYYY-MM-DD&to=YYYY-MM-DD, optional ?role=).
// Powers the Yesterday, Last 7 days and Custom range tabs.
const MAX_RANGE_DAYS = 92
router.get('/range', async (req, res) => {
  const from = String(req.query.from)
  const to = String(req.query.to)
  if (!isRealDate(from) || !isRealDate(to)) {
    return res.status(400).json({ message: 'from and to must be valid YYYY-MM-DD dates' })
  }
  if (from > to) return res.status(400).json({ message: 'from must be on or before to' })

  const days = []
  for (let d = from; d <= to; d = nextDay(d)) {
    days.push(d)
    if (days.length > MAX_RANGE_DAYS) {
      return res.status(400).json({ message: `Range can be at most ${MAX_RANGE_DAYS} days` })
    }
  }
  const roleFilter = parseRole(req, res)
  if (!roleFilter) return

  const { rows, halfDayAfter: halfLabel, lateAfter: lateLabel } = await buildRows(days, roleFilter)
  res.json({ from, to, timeZone: timeZone(), halfDayAfter: halfLabel, lateAfter: lateLabel, rows })
})

/* ------------------------------ Leave requests ------------------------------ */

const LEAVE_STATUSES = ['pending', 'approved', 'rejected']
// Tasks each employee has (owner or member) and how many of them are approved,
// keyed by employee id. Shown as "approved/total" on the Leave requests table.
const taskStatsFor = async (employeeIds) => {
  const stats = new Map()
  const ids = [...new Set(employeeIds.map(String))].map((id) => new mongoose.Types.ObjectId(id))
  if (!ids.length) return stats

  const rows = await Task.aggregate([
    { $match: { $or: [{ assignedTo: { $in: ids } }, { members: { $in: ids } }] } },
    { $project: { status: 1, people: { $setUnion: [['$assignedTo'], { $ifNull: ['$members', []] }] } } },
    { $unwind: '$people' },
    { $match: { people: { $in: ids } } },
    {
      $group: {
        _id: '$people',
        total: { $sum: 1 },
        approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
      },
    },
  ])
  for (const r of rows) stats.set(String(r._id), { total: r.total, approved: r.approved })
  return stats
}

const leaveStats = (leaves) => taskStatsFor(leaves.map((l) => l.employee?._id).filter(Boolean))

// Working days a leave is charged for: weekly-off days are skipped, a half day counts 0.5.
const leaveWorkingDays = (l) => {
  let count = 0
  const end = new Date(`${l.toDate}T12:00:00Z`)
  for (let d = new Date(`${l.fromDate}T12:00:00Z`); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    if (!isWeeklyOff(d.toISOString().slice(0, 10))) count++
  }
  return count * (l.dayType === 'half' ? 0.5 : 1)
}

const LEAVE_TYPES = ['paid_sick', 'privileged']

// Decisions in the order they were made. Older leaves saved before history existed fall back to their last decision.
const historyOf = (l) => {
  const rows = (l.history || []).map((h) => ({ status: h.status, by: h.byName || '', at: h.at }))
  if (rows.length === 0 && l.status !== 'pending' && l.reviewedAt) {
    rows.push({ status: l.status, by: l.reviewedBy?.name || l.reviewedByName || '', at: l.reviewedAt })
  }
  return rows
}

const leaveShape = (l, stats) => ({
  id: l._id,
  employee: l.employee
    ? { id: l.employee._id, name: l.employee.name, email: l.employee.email, role: l.employee.role, ...profileOf(l.employee) }
    : null,
  leaveType: l.leaveType || 'paid_sick',
  dayType: l.dayType || 'full',
  fromDate: l.fromDate,
  toDate: l.toDate,
  days: leaveWorkingDays(l),
  reason: l.reason || '',
  status: l.status,
  reviewedBy: l.reviewedBy
    ? { id: l.reviewedBy._id, name: l.reviewedBy.name }
    : l.reviewedByName
      ? { id: null, name: l.reviewedByName }
      : null,
  reviewedAt: l.reviewedAt,
  history: historyOf(l),
  createdAt: l.createdAt,
  taskStatus: (l.employee && stats?.get(String(l.employee._id))) || { total: 0, approved: 0 },
})

// List leave requests (?status=pending|approved|rejected, ?from=&to= to find ones overlapping that range).
router.get('/leaves', async (req, res) => {
  const { status, from, to } = req.query
  const filter = {}
  if (status) {
    if (!LEAVE_STATUSES.includes(String(status))) return res.status(400).json({ message: 'Invalid status' })
    filter.status = String(status)
  }
  if (from) {
    if (!isRealDate(String(from))) return res.status(400).json({ message: 'from must be YYYY-MM-DD' })
    filter.toDate = { $gte: String(from) }
  }
  if (to) {
    if (!isRealDate(String(to))) return res.status(400).json({ message: 'to must be YYYY-MM-DD' })
    filter.fromDate = { $lte: String(to) }
  }

  const leaves = await Leave.find(filter)
    .sort({ createdAt: -1 })
    .limit(500)
    .populate('employee', `name email role ${PROFILE_FIELDS}`)
    .populate('reviewedBy', 'name')

  const all = await Leave.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }])
  const counts = { pending: 0, approved: 0, rejected: 0 }
  for (const x of all) if (x._id in counts) counts[x._id] = x.n

  const shown = leaves.filter((l) => l.employee)
  const stats = await leaveStats(shown)
  res.json({ counts, leaves: shown.map((l) => leaveShape(l, stats)) })
})

// Log a leave request for an employee.
router.post('/leaves', async (req, res) => {
  const { employee, leaveType = 'paid_sick', dayType = 'full', fromDate, toDate, reason = '' } = req.body || {}
  if (!mongoose.isValidObjectId(employee)) return res.status(400).json({ message: 'Choose an employee' })
  if (!LEAVE_TYPES.includes(leaveType)) return res.status(400).json({ message: 'Invalid leave type' })
  if (!['full', 'half'].includes(dayType)) return res.status(400).json({ message: 'Invalid day type' })
  if (!isRealDate(String(fromDate)) || !isRealDate(String(toDate))) {
    return res.status(400).json({ message: 'Dates must be valid' })
  }
  if (fromDate > toDate) return res.status(400).json({ message: 'From date must be on or before the To date' })
  if (dayType === 'half' && fromDate !== toDate) {
    return res.status(400).json({ message: 'A half day covers a single date' })
  }
  const user = await User.findOne({ _id: employee, ...activeUsers }).select('_id')
  if (!user) return res.status(404).json({ message: 'Employee not found' })

  const leave = await Leave.create({
    employee: user._id,
    leaveType,
    dayType,
    fromDate,
    toDate,
    reason: String(reason).slice(0, 500),
  })
  await leave.populate('employee', `name email role ${PROFILE_FIELDS}`)
  res.status(201).json(leaveShape(leave, await leaveStats([leave])))
})

// Approve or reject (or put back to pending) a leave request.
router.patch('/leaves/:id', async (req, res) => {
  const { status } = req.body || {}
  if (!LEAVE_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' })
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Leave request not found' })

  const leave = await Leave.findById(req.params.id)
  if (!leave) return res.status(404).json({ message: 'Leave request not found' })

  // Seed the log for leaves decided before history existed, so the earlier decision is not lost.
  if ((leave.history || []).length === 0 && leave.status !== 'pending' && leave.reviewedAt) {
    leave.history.push({
      status: leave.status,
      by: leave.reviewedBy || null,
      byName: leave.reviewedByName || '',
      at: leave.reviewedAt,
    })
  }

  const byName = String(req.user?.name || '').slice(0, 120)
  const at = new Date()
  leave.status = status
  leave.reviewedBy = status === 'pending' || !mongoose.isValidObjectId(req.user?._id) ? null : req.user._id
  leave.reviewedByName = status === 'pending' ? '' : byName
  leave.reviewedAt = status === 'pending' ? null : at
  leave.history.push({ status, by: leave.reviewedBy, byName, at })
  await leave.save()
  await leave.populate([
    { path: 'employee', select: `name email role ${PROFILE_FIELDS}` },
    { path: 'reviewedBy', select: 'name' },
  ])
  res.json(leaveShape(leave, await leaveStats([leave])))
})

export default router
