import { Router } from 'express'
import User from '../models/User.js'
import Session from '../models/Session.js'

// Mounted under /api/admin/presence (after protect + adminOnly).
const router = Router()
const ONLINE_WINDOW_MS = 5 * 60 * 1000 // no activity for 5 min => offline

// Who is online or offline right now, based on each person's latest login session.
router.get('/', async (req, res) => {
  const now = Date.now()
  const [users, latest] = await Promise.all([
    User.find({ isActive: { $ne: false } }).select('name email role employeeId employment.department employment.designation').sort({ name: 1 }),
    Session.aggregate([
      { $sort: { loginAt: -1 } },
      { $group: { _id: '$user', session: { $first: '$$ROOT' } } },
    ]),
  ])
  const byUser = new Map(latest.map((x) => [String(x._id), x.session]))

  const people = users.map((u) => {
    const s = byUser.get(String(u._id))
    const online = !!s && !s.logoutAt && now - new Date(s.lastSeenAt).getTime() <= ONLINE_WINDOW_MS
    return {
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      employeeId: u.employeeId || '',
      designation: u.employment?.designation || '',
      department: u.employment?.department || '',
      online,
      since: online ? s.loginAt : null,
      lastSeen: s ? (online ? s.lastSeenAt : s.logoutAt || s.lastSeenAt) : null,
    }
  })
  const onlineCount = people.filter((p) => p.online).length
  res.json({
    updatedAt: new Date(now),
    summary: { total: people.length, online: onlineCount, offline: people.length - onlineCount },
    people,
  })
})

export default router
