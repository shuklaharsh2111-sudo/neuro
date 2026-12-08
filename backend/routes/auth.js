import { Router } from 'express'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Session from '../models/Session.js'
import { protect, sessionIdFromRequest } from '../middleware/auth.js'

const router = Router()

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role })
<<<<<<< HEAD
=======

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' })
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70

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

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {}
  const user = await User.findOne({ email: String(email || '').toLowerCase().trim() }).select('+password')
  if (!user || !(await user.matchPassword(password || ''))) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  if (user.isActive === false) {
    return res.status(403).json({ message: 'This account has been deactivated' })
  }
<<<<<<< HEAD
  await sendToken(res, user)
=======
  sendToken(res, user)
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70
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
