export const api = { withCredentials: true }

export const ROLES = ['admin', 'hr', 'user']

// Documents HR collects for every employee (same list as the Add/Edit User form).
export const DOCUMENT_TYPES = [
  'Updated Resume', 'Aadhar Card', 'PAN Card', 'Address Proof',
  'Educational Certificates', 'Three Months Payslip',
  'Experience/Relieving Letter', 'Signed Offer Letter',
  'Signed Employment Agreement', 'Signed NDA', 'Medical Certificate',
  'Signed HR Manual', 'Background Verification (BGV) Report'
]

// How many of the required documents are attached, e.g. 5 of 13.
export const countAttachedDocs = user => {
  const attached = new Set(
    (user.documents || [])
      .filter(doc => doc?.url && DOCUMENT_TYPES.includes(doc.category))
      .map(doc => doc.category)
  )
  return attached.size
}

export const getId = value => {
  if (!value) return ''
  if (typeof value === 'object') return value.id || value._id || ''
  return value
}

export const roleLabel = role =>
  role === 'hr' ? 'HR' : role ? role.charAt(0).toUpperCase() + role.slice(1) : '—'

export const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || 'U'

export const fmtJoined = dateValue => {
  const date = dateValue ? new Date(dateValue) : null

  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
    : '—'
}

export const errMsg = (err, fallback = 'Something went wrong. Is the server running?') =>
  err.response?.data?.message || fallback
