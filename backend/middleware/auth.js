import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Session from '../models/Session.js'

function readToken(req) {
  if (req.cookies?.token) return req.cookies.token
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return null
}

// Remember we saw this session, at most once a minute, without slowing requests down.
const lastTouch = new Map()
function touchSession(sid) {
  const now = Date.now()
  if (now - (lastTouch.get(sid) || 0) < 60_000) return
  if (lastTouch.size > 5000) lastTouch.clear()
  lastTouch.set(sid, now)
  Session.updateOne({ _id: sid, logoutAt: null }, { $set: { lastSeenAt: new Date() } }).catch(() => {})
}

// Session id stored in the login token (even if the token has expired). Used by logout.
export function sessionIdFromRequest(req) {
  const token = readToken(req)
  if (!token) return null
  try {
    const { sid } = jwt.verify(token, process.env.JWT_SECRET, { ignoreExpiration: true })
    return sid && mongoose.isValidObjectId(sid) ? String(sid) : null
  } catch {
    return null
  }
}

async function userFromToken(req) {
  const token = readToken(req)
  if (!token) return null
  try {
    const { id, sid } = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(id)
    if (!user || user.isActive === false) return null
    if (sid && mongoose.isValidObjectId(sid)) touchSession(String(sid))
    return user
  } catch {
    return null
  }
}

export async function protect(req, res, next) {
  const user = await userFromToken(req)
  if (!user) return res.status(401).json({ message: 'Not authenticated' })
  req.user = user
  next()
}

// Uses the logged-in user if there is one. In development only, falls back to
// the seeded demo user so the dashboard works before a login page exists.
export async function protectOrDemo(req, res, next) {
  let user = await userFromToken(req)
  if (!user && process.env.NODE_ENV !== 'production') {
    user = await User.findOne({ email: 'demo@neuro.com' })
  }
  if (!user) return res.status(401).json({ message: 'Not authenticated' })
  req.user = user
  next()
}

// Must run after `protect`. Real login only - never the demo fallback.
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return res.status(403).json({ message: 'You do not have access to this area' })
  }
  next()
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' })
  }
  next()
}

// The HR panel is for HR staff. Admins may open it too (they can already
// manage every account); change this one list to make it HR-only.
export const HR_PANEL_ROLES = ['hr', 'admin']
export const hrAccess = requireRole(...HR_PANEL_ROLES)
