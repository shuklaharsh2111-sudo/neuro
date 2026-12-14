import express from 'express'
import Session from '../models/Session.js'
import Leave from '../models/Leave.js'
import { protect } from '../middleware/auth.js'

const router = express.Router()
const TZ = process.env.ATTENDANCE_TZ || 'Asia/Kolkata'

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
      const weekday = new Date(`${date}T12:00:00`).getDay()

      if (weekday === 0) continue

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


router.get('/leaves', protect, async (req, res) => {
  try {
    const leaves = await Leave.find({ employee: req.user._id }).sort({ createdAt: -1 }).lean()
    res.json({ leaves })
  } catch {
    res.status(500).json({ message: 'Unable to load leave requests' })
  }
})

router.post('/leaves', protect, async (req, res) => {
  try {
    const { dayType, fromDate, toDate, reason } = req.body

    if (!['full', 'half'].includes(dayType)) return res.status(400).json({ message: 'Invalid leave type' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toDate || '')) {
      return res.status(400).json({ message: 'Valid leave dates are required' })
    }
    if (toDate < fromDate) return res.status(400).json({ message: 'End date must be after start date' })
    if (dayType === 'half' && fromDate !== toDate) return res.status(400).json({ message: 'Half day leave must be for one day' })

    const leave = await Leave.create({
      employee: req.user._id,
      dayType,
      fromDate,
      toDate,
      reason: String(reason || '').trim(),
      status: 'pending',
    })

    res.status(201).json({ leave, message: 'Leave request submitted' })
  } catch {
    res.status(500).json({ message: 'Unable to submit leave request' })
  }
})

export default router