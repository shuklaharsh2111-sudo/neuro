// Client Servicing users handle a limited set of brands, assigned by an admin.
// Brands are stored by name in user.responsibilities.assignedBrands.
export const MAX_CS_BRANDS = 5

const norm = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

export const isClientServicingDept = (department) => norm(department) === 'client servicing'

// Client Servicing staff who are not admins: the only ones limited to their assigned brands.
export const isBrandRestricted = (user) =>
  !['admin', 'superadmin'].includes(user?.role) && isClientServicingDept(user?.employment?.department)

export const brandKey = norm

export const assignedBrandKeys = (user) =>
  [...new Set((user?.responsibilities?.assignedBrands || []).map(norm).filter(Boolean))]
