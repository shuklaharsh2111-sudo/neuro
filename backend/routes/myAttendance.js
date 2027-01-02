import express from 'express'
import Session from '../models/Session.js'
import Leave from '../models/Leave.js'
import { protect } from '../middleware/auth.js'
import User from '../models/User.js'
import { isWeeklyOff } from '../utils/weeklyOff.js'

const router = express.Router()
const TZ = process.env.ATTENDANCE_TZ || 'Asia/Kolkata'

const leaveDayCount = (from, to) => {
  let count = 0
  const start = new Date(`${from}T12:00:00Z`)
  const end = new Date(`${to}T12:00:00Z`)

  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    if (!isWeeklyOff(d.toISOString().slice(0, 10))) count++
  }

  return count
}

// Leave days charged for one request: working days in range, half day = 0.5.
const leaveUnits = (l) => leaveDayCount(l.fromDate, l.toDate) * (l.dayType === 'half' ? 0.5 : 1)

const addDays = (date, days) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const addMonths = (date, months) => {
  const d = new Date(`${date}T12:00:00Z`)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, lastDay))
  return d.toISOString().slice(0, 10)
}

// Leave policy (fixed for every account, based on length of service from the joining date):
//  - First year of service: 3 Paid Sick leaves only (no Privileged leaves yet).
//  - From the 1st anniversary, every policy year: 6 Paid Sick + 6 Privileged leaves.
const FIRST_YEAR_SICK = 3
const REGULAR_SICK = 6
const REGULAR_PRIVILEGED = 6
const LEAVE_INELIGIBLE_STATUSES = ['Resigned', 'Terminated', 'Absconded']

const getLeavePolicy = (user) => {
  // Accounts with no joining date set fall back to the account creation date,
  // so every default account still gets its leave provision.
  const joiningSource = user.employment?.joiningDate || user.createdAt
  const joiningDate = joiningSource ? dayKey(joiningSource) : null

  if (!joiningDate || LEAVE_INELIGIBLE_STATUSES.includes(user.employment?.status)) {
    return {
      policy: 'not_eligible',
      joiningDate,
      policyStart: null,
      policyEnd: null,
      paidSickEntitlement: 0,
      privilegedEntitlement: 0,
      privilegedStartsOn: null,
      upcoming: null,
      isFirstYear: false,
      isRegular: false,
    }
  }

  const today = dayKey(new Date())
  const firstAnniversary = addMonths(joiningDate, 12)

  // First year: 3 Paid Sick only. Show what unlocks on the 1st anniversary.
  if (today < firstAnniversary) {
    return {
      policy: 'first_year',
      joiningDate,
      policyStart: joiningDate,
      policyEnd: addDays(firstAnniversary, -1),
      paidSickEntitlement: FIRST_YEAR_SICK,
      privilegedEntitlement: 0,
      privilegedStartsOn: firstAnniversary,
      upcoming: {
        startsOn: firstAnniversary,
        paidSick: REGULAR_SICK,
        privileged: REGULAR_PRIVILEGED,
      },
      isFirstYear: true,
      isRegular: false,
    }
  }

  // After 1 year: 6 Paid Sick + 6 Privileged, renewed on every work anniversary.
  let n = 1
  while (addMonths(joiningDate, 12 * (n + 1)) <= today) n++

  return {
    policy: 'regular',
    joiningDate,
    policyStart: addMonths(joiningDate, 12 * n),
    policyEnd: addDays(addMonths(joiningDate, 12 * (n + 1)), -1),
    paidSickEntitlement: REGULAR_SICK,
    privilegedEntitlement: REGULAR_PRIVILEGED,
    privilegedStartsOn: firstAnniversary,
    upcoming: null,
    isFirstYear: false,
    isRegular: true,
  }
}

const getLeaveBalance = async (user) => {
  const policy = getLeavePolicy(user)
  const allLeaves = await Leave.find({ employee: user._id }).lean()

  const countLeave = (leaveType, start, end, statuses = ['approved', 'pending']) => {
    return allLeaves
      .filter((l) =>
        (l.leaveType || 'paid_sick') === leaveType &&
        statuses.includes(l.status) &&
        l.fromDate >= start &&
        l.toDate <= end
      )
      .reduce((sum, l) => sum + leaveUnits(l), 0)
  }

  const sickUsed = policy.policyStart
    ? countLeave('paid_sick', policy.policyStart, policy.policyEnd)
    : 0

  const privilegedUsed = policy.policyStart
    ? countLeave('privileged', policy.policyStart, policy.policyEnd)
    : 0

  return {
    ...policy,
    paidSickUsed: sickUsed,
    privilegedUsed,
    paidSickRemaining: Math.max(0, policy.paidSickEntitlement - sickUsed),
    privilegedRemaining: Math.max(0, policy.privilegedEntitlement - privilegedUsed),
  }
}

const pad = (n) => String(n).padStart(2, '0')

const dayKey = (date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}

const dateAt = (key) => new Date(`${key}T00:00:00+05:30`)

const timeLabel = (date) => date
  ? new Date(date).toLocaleTimeString('en-IN', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  : '—'

const duration = (start, end) => Math.max(0, Math.floor((new Date(end) - new Date(start)) / 60000))

const formatMinutes = (mins) => `${Math.floor(mins / 60)}h ${pad(mins % 60)}m`

// Working-time calculation, identical to the Admin/HR attendance page
// (routes/adminAttendance.js) so both pages show the same hours for a day:
// time spent logged in, with same-day sessions merged - overlapping
// sessions (two tabs/devices) count once, gaps between a logout and the
// next login are not counted, an active session counts until now, and an
// open session that stopped pinging ends at its last activity.
const ONLINE_WINDOW_MS = 5 * 60 * 1000 // no activity for 5 min => not online

function sessionState(s, nowMs) {
  const open = !s.logoutAt
  const active = open && nowMs - new Date(s.lastSeenAt).getTime() <= ONLINE_WINDOW_MS
  const endedAt = s.logoutAt || (active ? null : s.lastSeenAt)
  return { active, endedAt: endedAt ? new Date(endedAt) : null }
}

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

const getStatus = (firstLogin, approvedLeave) => {
  if (approvedLeave) return approvedLeave.dayType === 'half' ? 'Half Day Leave' : 'On Leave'
  if (!firstLogin) return 'Absent'
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(firstLogin)
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  const mins = Number(p.hour) * 60 + Number(p.minute)
  if (mins >= 720) return 'Half Day'
  if (mins > 615) return 'Late'
  return 'Present'
}

const getDayData = (sessions, date, leave) => {
  const daySessions = sessions.filter((s) => dayKey(s.loginAt) === date)
  const firstLogin = daySessions.length ? daySessions.reduce((a, b) => new Date(a.loginAt) < new Date(b.loginAt) ? a : b).loginAt : null
  const lastLogout = daySessions.reduce((latest, s) => {
    if (!s.logoutAt) return latest
    return !latest || new Date(s.logoutAt) > new Date(latest) ? s.logoutAt : latest
  }, null)

  const now = new Date()
  const nowMs = now.getTime()
  const minutes = workedMinutes(
    daySessions.map((s) => [s.loginAt, sessionState(s, nowMs).endedAt || now])
  )

  const approvedLeave = leave.find((l) => l.status === 'approved' && l.fromDate <= date && l.toDate >= date)

  return {
    date,
    firstLogin,
    lastLogout,
    loginTime: timeLabel(firstLogin),
    logoutTime: timeLabel(lastLogout),
    minutes,
    workingHours: formatMinutes(minutes),
    status: getStatus(firstLogin, approvedLeave),
    sessions: daySessions.map((s) => {
      const { active, endedAt } = sessionState(s, nowMs)
      const mins = duration(s.loginAt, endedAt || now)
      return {
        loginAt: s.loginAt,
        logoutAt: s.logoutAt,
        loginTime: timeLabel(s.loginAt),
        logoutTime: timeLabel(s.logoutAt),
        minutes: mins,
        workingHours: formatMinutes(mins),
        active,
      }
    }),
  }
}

router.get('/current', protect, async (req, res) => {
  try {
    const today = dayKey(new Date())
    const sessions = await Session.find({ user: req.user._id }).sort({ loginAt: 1 }).lean()
    const leaves = await Leave.find({ employee: req.user._id }).lean()
    const data = getDayData(sessions, today, leaves)

    res.json({
      date: today,
      timeZone: TZ,
      lateAfter: '10:15',
      halfDayAfter: '12:00',
      ...data,
    })
  } catch (err) {
    res.status(500).json({ message: 'Unable to load attendance' })
  }
})


router.get('/monthly', protect, async (req, res) => {
  try {
    const month = req.query.month || dayKey(new Date())

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ message: 'Invalid month' })
    }

    const year = Number(month.slice(0, 4))
    const monthNumber = Number(month.slice(5, 7))

    if (monthNumber < 1 || monthNumber > 12) {
      return res.status(400).json({ message: 'Invalid month' })
    }

    const start = `${month}-01`

    const endDate = new Date(year, monthNumber, 0)
    const end = `${month}-${pad(endDate.getDate())}`

    const nextMonthStart =
      monthNumber === 12
        ? `${year + 1}-01-01`
        : `${year}-${pad(monthNumber + 1)}-01`

    const sessions = await Session.find({
      user: req.user._id,
      loginAt: {
        $gte: dateAt(start),
        $lt: dateAt(nextMonthStart),
      },
    })
      .sort({ loginAt: 1 })
      .lean()

    const leaves = await Leave.find({
      employee: req.user._id,
      fromDate: { $lte: end },
      toDate: { $gte: start },
    }).lean()

    const days = []

    for (let d = 1; d <= endDate.getDate(); d++) {
      const date = `${month}-${pad(d)}`
      if (isWeeklyOff(date)) continue

      const daySessions = sessions.filter(
        (s) => dayKey(s.loginAt) === date
      )

      const approvedLeave = leaves.find(
        (l) =>
          l.status === 'approved' &&
          l.fromDate <= date &&
          l.toDate >= date
      )

      const row = getDayData(daySessions, date, leaves)

      if (approvedLeave && !row.firstLogin) {
        row.status =
          approvedLeave.dayType === 'half'
            ? 'Half Day Leave'
            : 'On Leave'
      }

      days.push(row)
    }

    res.json({
      month,
      timeZone: TZ,
      days,
    })
  } catch (err) {
    console.error('Monthly attendance error:', err)
    res.status(500).json({
      message: 'Unable to load monthly attendance',
    })
  }
})

router.get('/leave-balance', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).lean()

    if (!user) return res.status(404).json({ message: 'Employee not found' })

    const balance = await getLeaveBalance(user)
    res.json({ balance })
  } catch (err) {
    console.error('Leave balance error:', err)
    res.status(500).json({ message: 'Unable to load leave balance' })
  }
})

router.get('/leaves', protect, async (req, res) => {
  try {
    const leaves = await Leave.find({ employee: req.user._id })
      .sort({ createdAt: -1 })
      .populate('reviewedBy', 'name')
      .lean()
    res.json({
      leaves: leaves.map((l) => ({
        ...l,
        days: leaveDayCount(l.fromDate, l.toDate) * (l.dayType === 'half' ? 0.5 : 1),
        reviewedBy: l.reviewedBy ? { name: l.reviewedBy.name } : null,
      })),
    })
  } catch {
    res.status(500).json({ message: 'Unable to load leave requests' })
  }
})

router.post('/leaves', protect, async (req, res) => {
  try {
    const { leaveType, dayType, fromDate, toDate, reason } = req.body

    if (!['paid_sick', 'privileged'].includes(leaveType)) {
      return res.status(400).json({ message: 'Invalid leave type' })
    }

    if (!['full', 'half'].includes(dayType)) {
      return res.status(400).json({ message: 'Invalid day type' })
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toDate || '')) {
      return res.status(400).json({ message: 'Valid leave dates are required' })
    }

    if (toDate < fromDate) {
      return res.status(400).json({ message: 'End date must be after start date' })
    }

    if (dayType === 'half' && fromDate !== toDate) {
      return res.status(400).json({ message: 'Half day leave must be for one day' })
    }

    const user = await User.findById(req.user._id).lean()

    if (!user) return res.status(404).json({ message: 'Employee not found' })

    const balance = await getLeaveBalance(user)
    const days = leaveDayCount(fromDate, toDate) * (dayType === 'half' ? 0.5 : 1)

    if (days < 1) {
      return res.status(400).json({ message: 'Select at least one working day' })
    }

    if (balance.policy === 'not_eligible') {
      return res.status(400).json({ message: 'Your employment leave policy is not active' })
    }

    const leaveLabel = leaveType === 'paid_sick' ? 'Paid Sick' : 'Privileged'

    if (balance.isFirstYear) {
      // First year: only Paid Sick leaves are provisioned.
      if (leaveType === 'privileged') {
        return res.status(400).json({ message: `Privileged Leaves start after one year of service (from ${balance.privilegedStartsOn})` })
      }

      // One full working day per application and only one leave in a calendar month.
      if (days !== 1 || dayType !== 'full') {
        return res.status(400).json({ message: 'First-year leave can only be applied for one full working day at a time' })
      }

      const month = fromDate.slice(0, 7)
      const existing = await Leave.find({
        employee: user._id,
        status: { $in: ['approved', 'pending'] },
        fromDate: { $gte: `${month}-01`, $lte: `${month}-31` },
      }).lean()

      if (existing.some((l) => l.fromDate.slice(0, 7) === month)) {
        return res.status(400).json({ message: 'You can apply for only one leave per month during your first year' })
      }
    }

    if (fromDate < balance.policyStart || toDate > balance.policyEnd) {
      return res.status(400).json({ message: 'Leave dates must be within your current leave policy year' })
    }

    // Remaining already deducts approved + pending leaves (getLeaveBalance),
    // so pending days must not be subtracted a second time here.
    const remaining = leaveType === 'paid_sick'
      ? balance.paidSickRemaining
      : balance.privilegedRemaining

    if (days > remaining) {
      return res.status(400).json({ message: `Insufficient ${leaveLabel} Leave balance` })
    }

    const overlap = await Leave.findOne({
      employee: user._id,
      status: { $in: ['approved', 'pending'] },
      fromDate: { $lte: toDate },
      toDate: { $gte: fromDate },
    })

    if (overlap) {
      return res.status(400).json({ message: 'You already have a pending or approved leave on these dates' })
    }

    const leave = await Leave.create({
      employee: user._id,
      leaveType,
      dayType,
      fromDate,
      toDate,
      reason: String(reason || '').trim(),
      status: 'pending',
    })

    res.status(201).json({ leave, message: 'Leave request submitted' })
  } catch (err) {
    console.error('Leave apply error:', err)
    res.status(500).json({ message: 'Unable to submit leave request' })
  }
})

// The signed-in person's own uploaded documents. Nobody else's can be asked for.
router.get('/documents', protect, async (req, res) => {
  try {
    const me = await User.findById(req.user._id).select('documents statutory.bankProof').lean()
    const documents = [...(me?.documents || [])]
    const proof = me?.statutory?.bankProof
    if (proof?.url) documents.push({ ...proof, category: 'Bank Proof' })
    res.json({
      documents: documents.filter((d) => d.url).map((d) => ({
        category: d.category || 'Other',
        name: d.originalName || d.name || d.category || 'Document',
        url: d.url,
        uploadedAt: d.uploadedAt || null,
      })),
    })
  } catch (err) {
    console.error('My documents error:', err)
    res.status(500).json({ message: 'Unable to load your documents' })
  }
})

export default router