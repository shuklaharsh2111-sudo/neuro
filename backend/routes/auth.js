import { Router } from 'express'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Session from '../models/Session.js'
import { protect, sessionIdFromRequest } from '../middleware/auth.js'

const router = Router()

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  avatar: u.avatar || '',
  designation: u.employment?.designation || '',
  department: u.employment?.department || '',
})

const sign = (id, sid) => jwt.sign({ id, sid: String(sid) }, process.env.JWT_SECRET, { expiresIn: '7d' })

async function sendToken(res, user, status = 200) {
  // Every login is a session; attendance is computed from these.
  const session = await Session.create({ user: user._id })
  const token = sign(user._id, session._id)
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
  res.status(status).json({ token, user: publicUser(user) })
}

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {}
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' })
  }
  if (await User.findOne({ email })) {
    return res.status(409).json({ message: 'Email already registered' })
  }
  const user = await User.create({ name, email, password })
  await sendToken(res, user, 201)
})

// Slow down password guessing: 8 failed sign-ins per email + IP in 15 minutes.
// In-memory, so it resets when the server restarts.
const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILS = 8
const fails = new Map()
const failKey = (req, email) => `${req.ip}|${email}`
const recentFails = (key) => {
  const entry = fails.get(key)
  if (!entry) return null
  if (Date.now() - entry.first > WINDOW_MS) {
    fails.delete(key)
    return null
  }
  return entry
}
setInterval(() => {
  for (const key of fails.keys()) recentFails(key)
}, WINDOW_MS).unref()

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {}
  const cleanEmail = String(email || '').toLowerCase().trim()

  if (!cleanEmail || !password) {
    return res.status(400).json({ message: 'Enter your email and password' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address' })
  }

  const key = failKey(req, cleanEmail)
  const entry = recentFails(key)
  if (entry && entry.count >= MAX_FAILS) {
    const retryAfter = Math.ceil((entry.first + WINDOW_MS - Date.now()) / 1000)
    return res.status(429).json({
      message: `Too many failed attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
      retryAfter,
    })
  }

  const user = await User.findOne({ email: cleanEmail }).select('+password')
  if (!user || !(await user.matchPassword(String(password)))) {
    const cur = recentFails(key) || { count: 0, first: Date.now() }
    cur.count += 1
    fails.set(key, cur)
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  fails.delete(key)
  if (user.isActive === false) {
    return res.status(403).json({ message: 'This account has been deactivated' })
  }
  await sendToken(res, user)
})

router.post('/logout', async (req, res) => {
  const sid = sessionIdFromRequest(req)
  if (sid) {
    await Session.updateOne({ _id: sid, logoutAt: null }, { $set: { logoutAt: new Date() } })
  }
  res.clearCookie('token')
  res.json({ message: 'Logged out' })
})

router.get('/me', protect, (req, res) => {
  res.json(publicUser(req.user))
})

export default router
