// Roles that may open the HR panel (keep in sync with HR_PANEL_ROLES in backend/middleware/auth.js).
export const HR_PANEL_ROLES = ['hr', 'admin']

// Where each role lands after signing in.
export const homeFor = (role) =>
  role === 'superadmin' ? '/superadmin' : role === 'admin' ? '/admin' : role === 'hr' ? '/hr' : '/'

export const roleLabel = (role) =>
  role === 'hr' ? 'HR' : role === 'superadmin' ? 'Super Admin' : role ? role.charAt(0).toUpperCase() + role.slice(1) : '—'

// Only Client Servicing, admins and the super admin may create tasks (keep in sync with canCreateTask in backend/routes/tasks.js).
export const canCreateTask = (user) =>
  ['admin', 'superadmin'].includes(user?.role) ||
  String(user?.department || '').trim().toLowerCase() === 'client servicing'

// A Client Servicing user can be given at most this many brands (keep in sync with MAX_CS_BRANDS in backend/utils/clientServicing.js).
export const MAX_CS_BRANDS = 5
export const isClientServicingDept = (department) =>
  String(department || '').trim().toLowerCase() === 'client servicing'
// Client Servicing staff (not admins) only see the brands an admin assigned to them.
export const isBrandRestricted = (user) =>
  !['admin', 'superadmin'].includes(user?.role) && isClientServicingDept(user?.department)

// A department manager is someone whose designation is "<Department> Manager" (keep in sync with isManager in backend/routes/tasks.js).
export const isManager = (user) => {
  const norm = (v) => String(v || '').trim().toLowerCase()
  return Boolean(norm(user?.department)) && norm(user?.designation) === `${norm(user?.department)} manager`
}
