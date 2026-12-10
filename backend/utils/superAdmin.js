import crypto from 'crypto'

// The super admin is not stored in the database: its email and password live only in the
// server's .env (SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD). Leave them empty to switch it off.
export function superAdminConfig() {
  const email = String(process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase()
  const password = String(process.env.SUPER_ADMIN_PASSWORD || '')
  if (!email || !password) return null
  return { email, password, name: String(process.env.SUPER_ADMIN_NAME || '').trim() || 'Super Admin' }
}

export const isSuperAdminEmail = (email) => {
  const cfg = superAdminConfig()
  return Boolean(cfg) && String(email || '').trim().toLowerCase() === cfg.email
}

// Compare through a hash so the check takes the same time whatever was typed.
const digest = (v) => crypto.createHash('sha256').update(String(v)).digest()

export function checkSuperAdminLogin(email, password) {
  const cfg = superAdminConfig()
  if (!cfg) return false
  const emailOk = crypto.timingSafeEqual(digest(String(email).trim().toLowerCase()), digest(cfg.email))
  const passwordOk = crypto.timingSafeEqual(digest(password), digest(cfg.password))
  return emailOk && passwordOk
}

// Stand-in for a user document, used by `req.user` on super admin requests.
export function superAdminUser() {
  const cfg = superAdminConfig()
  if (!cfg) return null
  return {
    _id: 'superadmin',
    name: cfg.name,
    email: cfg.email,
    role: 'superadmin',
    avatar: '',
    isActive: true,
    isSuperAdmin: true,
  }
}

export function warnIfWeak() {
  const cfg = superAdminConfig()
  if (cfg && cfg.password.length < 12) {
    console.warn('SUPER_ADMIN_PASSWORD is shorter than 12 characters. Use a longer one.')
  }
}
