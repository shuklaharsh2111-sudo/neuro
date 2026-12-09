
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
  employeeId: u.employeeId || '',
  role: u.role,
  avatar: u.avatar || '',
  designation: u.employment?.designation || '',
  department: u.employment?.department || '',
})

const sign = (id, sid) =>
  jwt.sign(
    { id, sid: String(sid) },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  )

async function sendToken(res, user, status = 200) {
  const session = await Session.create({ user: user._id })
  const token = sign(user._id, session._id)

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })

  res.status(status).json({
    token,
    user: publicUser(user),
  })
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {}

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({
        message: 'Email already registered',
      })
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    })

    await sendToken(res, user, 201)
  } catch (err) {
    console.error('Register error:', err)
    res.status(500).json({ message: 'Unable to register user' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const identifier = String(req.body?.email || '').trim()
    const password = String(req.body?.password || '')

    if (!identifier || !password) {
      return res.status(400).json({
        message: 'Login ID and password are required',
      })
    }

    const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

    const user = await User.findOne({
      $or: [
        { email: { $regex: `^${escaped}$`, $options: 'i' } },
        { employeeId: { $regex: `^${escaped}$`, $options: 'i' } },
      ],
    }).select('+password')

    if (!user || !user.password || !(await user.matchPassword(password))) {
      return res.status(401).json({
        message: 'Invalid login ID or password',
      })
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: 'This account has been deactivated',
      })
    }

    await sendToken(res, user)
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({
      message: 'Unable to login. Please try again.',
    })
  }
})

router.post('/logout', async (req, res) => {
  try {
    const sid = sessionIdFromRequest(req)

    if (sid) {
      await Session.updateOne(
        { _id: sid, logoutAt: null },
        { $set: { logoutAt: new Date() } }
      )
    }

    res.clearCookie('token')
    res.json({ message: 'Logged out' })
  } catch (err) {
    console.error('Logout error:', err)
    res.status(500).json({ message: 'Unable to logout' })
  }
})

router.get('/me', protect, (req, res) => {
  res.json(publicUser(req.user))
})

export default router