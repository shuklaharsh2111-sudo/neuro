import { Router } from 'express'
import User from '../models/User.js'
import Session from '../models/Session.js'
import presenceRoutes from './adminPresence.js'
import {
  MONTH_RE,
  halfDayAfter,
  isRealDate,
  lateAfter,
  localParts,
  monthDays,
  timeZone,
  weekday,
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

// Live view of today: who is online, signed out, late or not in yet.
router.get('/today', async (req, res) => {
  const now = new Date()
  const nowMs = now.getTime()
  const today = localParts(now).dayKey
  const late = lateAfter()
  const half = halfDayAfter()

  const [users, sessions] = await Promise.all([
    User.find(activeUsers).select('name email role').sort({ name: 1 }),
    Session.find({ loginAt: windowFor(today, today) }),
  ])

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
    .populate('user', 'name email role')

  const records = sessions
    .filter((s) => s.user && localParts(s.loginAt).dayKey === date)
    .filter((s) => !roleFilter.role || s.user.role === roleFilter.role)
    .map((s) => {
      const { active, endedAt } = sessionState(s, nowMs)
      return {
        id: s._id,
        userId: s.user._id,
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

// Month overview per person (?month=YYYY-MM, optional ?role=). Sundays are excluded.
router.get('/monthly', async (req, res) => {
  const { month } = req.query
  if (!MONTH_RE.test(String(month))) {
    return res.status(400).json({ message: 'month must be YYYY-MM' })
  }
  const roleFilter = parseRole(req, res)
  if (!roleFilter) return

  const now = new Date()
  const nowMs = now.getTime()
  const today = localParts(now).dayKey
  const days = monthDays(month)
  const half = halfDayAfter()

  const [users, sessions, firstEver] = await Promise.all([
    User.find({ ...activeUsers, ...roleFilter }).select('name email role createdAt').sort({ name: 1 }),
    Session.find({ loginAt: windowFor(days[0], days[days.length - 1]) }),
    Session.findOne().sort({ loginAt: 1 }).select('loginAt'),
  ])

  // Days before tracking existed can't be judged, so never count them as absent.
  const trackingStart = firstEver ? localParts(firstEver.loginAt).dayKey : today

  // userId -> dayKey -> sessions
  const byUser = new Map()
  for (const s of sessions) {
    const dayKey = localParts(s.loginAt).dayKey
    if (!dayKey.startsWith(`${month}-`)) continue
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
      if (d > today || weekday(d) === 0) continue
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
      daily.push({ date: d, status, firstLogin, lastLogout, minutes })
    }

    const fullDays = daily.filter((x) => x.status === 'present').length
    const halfDays = daily.filter((x) => x.status === 'half').length
    const absentDays = daily.filter((x) => x.status === 'absent').length
    return {
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      login: avg(loginMins),
      logout: avg(logoutMins),
      fullDays,
      halfDays,
      workingDays: fullDays + halfDays * 0.5,
      absentDays,
      daily,
    }
  })

  res.json({ month, timeZone: timeZone(), halfDayAfter: half.label, rows })
})

export default router
