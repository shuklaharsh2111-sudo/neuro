import { Router } from 'express'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { protect } from '../middleware/auth.js'

const router = Router()

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' })

function sendToken(res, user, status = 200) {
  const token = sign(user._id)
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
  res.status(status).json({ token, user: { id: user._id, name: user.name, email: user.email } })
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
  sendToken(res, user, 201)
})

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {}
  const user = await User.findOne({ email }).select('+password')
  if (!user || !(await user.matchPassword(password || ''))) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  sendToken(res, user)
})

router.post('/logout', (req, res) => {
  res.clearCookie('token')
  res.json({ message: 'Logged out' })
})

router.get('/me', protect, (req, res) => {
  res.json({ id: req.user._id, name: req.user.name, email: req.user.email })
})

export default router
