import { Router } from 'express'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Session from '../models/Session.js'
import multer from 'multer'
import cloudinary from '../config/cloudinary.js'
import { protect, protectAllowSuper, sessionIdFromRequest } from '../middleware/auth.js'
import { checkSuperAdminLogin, isSuperAdminEmail, superAdminConfig, superAdminUser } from '../utils/superAdmin.js'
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
  if (isSuperAdminEmail(email) || (await User.findOne({ email }))) {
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
  // Super admin: checked against the server's .env, no database record and no attendance session.
  if (superAdminConfig() && cleanEmail === superAdminConfig().email) {
    if (!checkSuperAdminLogin(cleanEmail, String(password))) {
      const cur = recentFails(key) || { count: 0, first: Date.now() }
      cur.count += 1
      fails.set(key, cur)
      return res.status(401).json({ message: 'Invalid email or password' })
    }
    fails.delete(key)
    const token = jwt.sign({ sa: true }, process.env.JWT_SECRET, { expiresIn: '12h' })
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 12 * 60 * 60 * 1000,
    })
    return res.json({ token, user: publicUser(superAdminUser()) })
  }
  const user = await User.findOne({
    $or: [
      { 'systemAccess.officialEmail': cleanEmail },
      {
        email: cleanEmail,
        $or: [
          { 'systemAccess.officialEmail': '' },
          { 'systemAccess.officialEmail': null },
          { 'systemAccess.officialEmail': { $exists: false } },
        ],
      },
    ],
  }).select('+password')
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
router.get('/me', protectAllowSuper, (req, res) => {
  res.json(publicUser(req.user))
})
/* --------------------------- account settings --------------------------- */
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Profile picture must be a JPG, PNG or WEBP image')),
})
// Change my own profile picture.
router.post(
  '/avatar',
  protect,
  (req, res, next) =>
    avatarUpload.single('file')(req, res, (err) => {
      if (!err) return next()
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'Picture must be 5 MB or smaller' : err.message
      res.status(400).json({ message })
    }),
  async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Please choose a picture' })
    try {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              folder: 'neuro/avatars',
              resource_type: 'image',
              transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'auto' }],
            },
            (error, out) => (error ? reject(error) : resolve(out))
          )
          .end(req.file.buffer)
      })
      req.user.avatar = result.secure_url
      await req.user.save()
      res.json({ avatar: req.user.avatar })
    } catch {
      res.status(500).json({ message: 'Could not upload the picture. Please try again.' })
    }
  }
)
router.delete('/avatar', protect, async (req, res) => {
  req.user.avatar = ''
  await req.user.save()
  res.json({ avatar: '' })
})
// Change my own password (must know the current one).
const pwFails = new Map()
router.post('/change-password', protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {}
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Enter your current and new password' })
  }
  const key = String(req.user._id)
  const entry = pwFails.get(key)
  if (entry && Date.now() - entry.first < WINDOW_MS && entry.count >= 5) {
    return res.status(429).json({ message: 'Too many wrong attempts. Try again in a few minutes.' })
  }
  const user = await User.findById(req.user._id).select('+password')
  if (!(await user.matchPassword(String(currentPassword)))) {
    const cur = entry && Date.now() - entry.first < WINDOW_MS ? entry : { count: 0, first: Date.now() }
    cur.count += 1
    pwFails.set(key, cur)
    return res.status(400).json({ message: 'Your current password is incorrect' })
  }
  pwFails.delete(key)
  const next = String(newPassword)
  if (next.length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters' })
  if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) {
    return res.status(400).json({ message: 'New password must include a letter and a number' })
  }
  if (next === String(currentPassword)) {
    return res.status(400).json({ message: 'New password must be different from the current one' })
  }
  user.password = next
  await user.save()
  res.json({ message: 'Password updated' })
})
export default router
