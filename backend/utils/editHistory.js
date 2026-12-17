import UserEditHistory from '../models/UserEditHistory.js'

// One shared audit trail for every employee edit, whether it comes from the Admin or the HR panel.
// Each saved edit stores who made it (name + role), when, and every field that changed.

const SENSITIVE_FIELDS = [
  'password',
  'statutory.pan',
  'statutory.aadhaarReference',
  'statutory.bankAccountNumber',
  'statutory.bankAccountHolderName',
  'statutory.ifsc',
]

const SKIPPED_FIELDS = ['_id', '__v', 'createdAt', 'updatedAt']

const isPlainObject = (value) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !value._bsontype

const flatten = (obj, prefix = '') => {
  const result = {}

  for (const [key, value] of Object.entries(obj || {})) {
    const path = prefix ? `${prefix}.${key}` : key

    if (isPlainObject(value)) Object.assign(result, flatten(value, path))
    else result[path] = value
  }

  return result
}

// Documents and assets are lists. Turn them into one readable line per item so the history shows
// "Aadhar Card: old.pdf -> new.pdf" instead of two whole JSON arrays.
const readable = (plain) => {
  const copy = { ...plain }

  const docs = {}
  for (const doc of plain.documents || []) {
    if (doc?.category) docs[doc.category] = doc.originalName || doc.name || doc.url || 'Uploaded'
  }
  copy.documents = docs

  const assets = {}
  ;(plain.assets || []).forEach((asset, index) => {
    const parts = [asset.assetType, asset.asset, asset.serialNumber].filter(Boolean)
    assets[`Asset ${index + 1}`] = parts.join(' · ') || 'Asset'
  })
  copy.assets = assets

  return copy
}

export const snapshotUser = (user) => user.toObject()

// Records who uploaded each document and when. A document that did not change keeps its old stamp.
export const stampDocuments = (user, beforeDocuments, actor) => {
  const previous = new Map((beforeDocuments || []).map((doc) => [doc.category, doc]))

  for (const doc of user.documents || []) {
    const old = previous.get(doc.category)

    if (old && old.url === doc.url) {
      doc.uploadedBy = old.uploadedBy || ''
      doc.uploadedByRole = old.uploadedByRole || ''
      doc.uploadedAt = old.uploadedAt || doc.uploadedAt
    } else {
      doc.uploadedBy = actor.name || actor.email || ''
      doc.uploadedByRole = actor.role || ''
      doc.uploadedAt = new Date()
    }
  }
}

// Same stamp for documents on a brand new employee (plain objects, before User.create).
export const stampNewDocuments = (documents, actor) =>
  (Array.isArray(documents) ? documents : []).map((doc) => ({
    ...doc,
    uploadedBy: actor.name || actor.email || '',
    uploadedByRole: actor.role || '',
    uploadedAt: new Date(),
  }))

export const diffUsers = (before, after) => {
  const oldFields = flatten(readable(before))
  const newFields = flatten(readable(after))
  const changes = []

  for (const field of new Set([...Object.keys(oldFields), ...Object.keys(newFields)])) {
    if (
      SKIPPED_FIELDS.includes(field) ||
      field.startsWith('password') ||
      field.endsWith('.uploadedBy') ||
      field.endsWith('.uploadedByRole')
    ) continue

    const oldValue = oldFields[field] ?? null
    const newValue = newFields[field] ?? null

    if (JSON.stringify(oldValue) === JSON.stringify(newValue)) continue

    const sensitive = SENSITIVE_FIELDS.includes(field)

    changes.push({
      field,
      oldValue: sensitive ? null : oldValue,
      newValue: sensitive ? null : newValue,
      sensitive,
    })
  }

  return changes
}

export const recordEdit = async ({ before, user, actor }) => {
  const changes = diffUsers(before, user.toObject())
  if (!changes.length) return

  await UserEditHistory.create({
    employee: user._id,
    editedBy: actor._id,
    editorName: actor.name || actor.email || '',
    editorRole: actor.role || '',
    changes,
    editedAt: new Date(),
  })
}

export const loadHistory = async (employeeId) => {
  const history = await UserEditHistory.find({ employee: employeeId })
    .sort({ editedAt: -1 })
    .populate('editedBy', 'name email role')
    .lean()

  return { totalEdits: history.length, history }
}

// ---------------------------------------------------------------------------------------------
// "Fill once" rule: when an employee is edited, details that already have a value are kept as they
// are. Only empty fields can be filled in. Uploads (documents, photo, bank proof) and the workflow
// fields below stay changeable.
// ---------------------------------------------------------------------------------------------
const OPEN_FIELDS = new Set([
  'role',
  'password',
  'avatar',
  'verification',
  'documents',
  'employment.status',
  'statutory.bankProof',
  'responsibilities.assignedBrands', // brands can be re-assigned any time (max 5 for Client Servicing)
])

const isEmpty = (value) => {
  if (value === null || value === undefined) return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'number') return value === 0
  if (typeof value === 'string') return value.trim() === ''
  if (value instanceof Date) return Number.isNaN(value.getTime())
  if (isPlainObject(value)) return Object.keys(value).length === 0
  return false // ObjectId and other values count as filled
}

const keepFilled = (existing, incoming, path) => {
  if (OPEN_FIELDS.has(path)) return incoming === undefined ? existing : incoming
  if (incoming === undefined) return existing

  // Lists of records (assets): saved rows keep their filled values, new rows can be added.
  if (Array.isArray(existing) && existing.length && existing.every(isPlainObject) && Array.isArray(incoming)) {
    const merged = existing.map((row, index) => keepFilled(row, incoming[index] ?? {}, path))
    return merged.concat(incoming.slice(existing.length))
  }

  if (isPlainObject(existing) && isPlainObject(incoming)) {
    const merged = { ...incoming }
    for (const key of Object.keys(existing)) {
      if (key === '_id') continue
      merged[key] = keepFilled(existing[key], incoming[key], path ? `${path}.${key}` : key)
    }
    return merged
  }

  return isEmpty(existing) ? incoming : existing
}

// Returns the request body with every already-filled detail replaced by its saved value.
export const lockFilledDetails = (before, body = {}) => {
  const result = { ...body }

  for (const key of Object.keys(body)) {
    if (key in before) result[key] = keepFilled(before[key], body[key], key)
  }

  // A kept manager can be an ObjectId; the routes expect an id string.
  if (result.manager && typeof result.manager === 'object') result.manager = String(result.manager)

  return result
}
