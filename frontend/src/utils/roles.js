// Roles that may open the HR panel (keep in sync with HR_PANEL_ROLES in backend/middleware/auth.js).
export const HR_PANEL_ROLES = ['hr', 'admin']

// Where each role lands after signing in.
export const homeFor = (role) =>
  role === 'superadmin' ? '/superadmin' : role === 'admin' ? '/admin' : role === 'hr' ? '/hr' : '/'

export const roleLabel = (role) =>
  role === 'hr' ? 'HR' : role === 'superadmin' ? 'Super Admin' : role ? role.charAt(0).toUpperCase() + role.slice(1) : '—'
