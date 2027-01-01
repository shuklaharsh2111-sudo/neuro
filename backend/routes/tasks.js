import { Router } from 'express'
import mongoose from 'mongoose'
import multer from 'multer'
import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import Task from '../models/Task.js'
import User from '../models/User.js'
import Company from '../models/Company.js'
import { protect } from '../middleware/auth.js'
import { superAdminConfig } from '../utils/superAdmin.js'
import { isManager, canJoinTeam } from '../utils/managers.js'
import { scopeOf } from '../utils/scope.js'
import { isBrandRestricted, assignedBrandKeys, brandKey, isClientServicingDept } from '../utils/clientServicing.js'
import { giveBrandToAssignees } from '../utils/giveBrand.js'

const router = Router()
router.use(protect)

// ---------------- File storage ----------------
// Work-submission files are saved on the server's disk (UPLOAD_DIR, default backend/uploads)
// and only ever served through the permission-checked route below.
const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads')
const MAX_UPLOAD_MB = Number(process.env.TASK_UPLOAD_MB) || 25

// Allow-list by extension; the content type we serve is ours, never the browser's.
const FILE_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.zip': 'application/zip',
}

const fileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
})

const filePath = (taskId, meta) => path.join(UPLOAD_ROOT, String(taskId), `${meta.id}${meta.ext}`)

// Browsers send UTF-8 names that multer may read as latin1.
function readableName(original) {
  const raw = String(original || 'file')
  const fixed = Buffer.from(raw, 'latin1').toString('utf8')
  const name = fixed.includes('\uFFFD') ? raw : fixed
  return name.replace(/[\\/\u0000-\u001f]/g, '_').trim().slice(0, 150) || 'file'
}

// id -> meta for every stored file of a task: its work submissions and its reference files.
function storedFiles(task) {
  const out = new Map()
  for (const s of task?.submissions || []) {
    for (const meta of Object.values(s?.fileMeta || {})) if (meta?.id) out.set(meta.id, meta)
  }
  for (const meta of Object.values(task?.references?.fileMeta || {})) if (meta?.id) out.set(meta.id, meta)
  for (const meta of Object.values(task?.descriptionFiles?.fileMeta || {})) if (meta?.id) out.set(meta.id, meta)
  return out
}

// Delete files that nothing points to any more (removed, or the task was reset).
async function removeUnreferenced(taskId, before, task) {
  const still = storedFiles(task)
  for (const [id, meta] of before) {
    if (still.has(id)) continue
    await fs.rm(filePath(taskId, meta), { force: true }).catch(() => { })
  }
}

// Only Client Servicing, admins and the super admin may create tasks (keep in sync with canCreateTask in frontend/src/utils/roles.js).
const canCreateTask = (u) =>
  ['admin', 'superadmin'].includes(u?.role) ||
  String(u?.employment?.department || '').trim().toLowerCase() === 'client servicing'

const REVIEW_ROLES = ['qc', 'mgmt', 'client']
const REMINDER_PRESETS = ['none', 'on_due', '15m', '30m', '60m', '1d', '2d', '1w', 'custom']
const REMINDER_UNITS = ['minutes', 'hours', 'days', 'weeks', 'months']

const bad = (message) => Object.assign(new Error(message), { status: 400 })
const validId = (id) => mongoose.isValidObjectId(id)

// The Brief needs a due date, a description, at least one member and one deliverable
// (the title is checked in readFields). References and competitors stay optional.
function requireBrief(f) {
  if (!f.dueDate) throw bad('Finish date is required')
  if (!f.description?.trim()) throw bad('Description is required')
  if (!f.members?.length && !f.superAdmin) throw bad('Assign at least one member')
  if (!f.deliverables?.some((d) => d.trim())) throw bad('Add at least one deliverable')
}

// A user sees tasks they own, created, or were added to.
const deptOf = (user) => String(user?.employment?.department || '').trim()
const sameDept = (a, b) => Boolean(a) && String(a).toLowerCase() === String(b || '').toLowerCase()
// A department manager also sees the tasks that flow through their department.
const visibleTo = (user) => ({
  $or: [
    { assignedTo: user._id }, { createdBy: user._id }, { members: user._id },
    ...(isManager(user)
      ? [{ 'departments.name': new RegExp(`^${deptOf(user).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }]
      : []),
  ],
})

const text = (v, max = 500) => String(v ?? '').trim().slice(0, max)
const list = (v, max = 500) => (Array.isArray(v) ? v.slice(0, 50).map((x) => text(x, max)) : [])

// 'YYYY-MM-DD' (or empty) -> Date at UTC midnight / null.
function parseDate(v) {
  if (v === '' || v == null) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw bad('Finish date must look like YYYY-MM-DD')
  const d = new Date(`${v}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) throw bad('Finish date is not a valid date')
  return d
}

function cleanComment(c) {
  return {
    id: Number(c?.id) || Date.now(),
    author: text(c?.author, 100),
    role: REVIEW_ROLES.includes(c?.role) ? c.role : undefined,
    text: text(c?.text, 2000),
    time: text(c?.time, 20),
  }
}

function cleanSubmissions(v) {
  if (!Array.isArray(v)) return []
  return v.slice(0, 50).map((s) => {
    const comments = {}
    if (s?.comments && typeof s.comments === 'object') {
      for (const [key, arr] of Object.entries(s.comments).slice(0, 100)) {
        comments[text(key, 600)] = Array.isArray(arr) ? arr.slice(0, 200).map(cleanComment) : []
      }
    }
    // The client may only say which stored file a name refers to (by id);
    // the details are looked up on the server in applySubmissionRules.
    const fileMeta = {}
    if (s?.fileMeta && typeof s.fileMeta === 'object') {
      for (const [name, m] of Object.entries(s.fileMeta).slice(0, 100)) {
        if (typeof m?.id === 'string') fileMeta[text(name, 600)] = { id: m.id.slice(0, 60) }
      }
    }
    return {
      files: list(s?.files),
      links: list(s?.links, 1000),
      fileMeta,
      comments,
    }
  })
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

// Per-deliverable owner / intern / due date. Same order as `deliverables`.
async function cleanDeliverableMeta(v, count) {
  const rows = Array.isArray(v) ? v.slice(0, 50) : []
  const wanted = new Set()
  for (const r of rows) {
    for (const k of ['owner', 'intern']) if (validId(r?.[k])) wanted.add(String(r[k]))
  }
  const found = wanted.size
    ? new Set(
      (await User.find({ _id: { $in: [...wanted] }, isActive: { $ne: false } }).select('_id')).map((u) =>
        String(u._id)
      )
    )
    : new Set()

  const out = []
  for (let i = 0; i < count; i += 1) {
    const r = rows[i] || {}
    const owner = found.has(String(r.owner)) ? String(r.owner) : ''
    const intern = found.has(String(r.intern)) ? String(r.intern) : ''
    const dueDate = r.dueDate ? String(r.dueDate) : ''
    if (dueDate && (!DATE_ONLY.test(dueDate) || Number.isNaN(new Date(`${dueDate}T00:00:00Z`).getTime()))) {
      throw bad(`Deliverable ${i + 1}: finish date must be a valid date`)
    }
    out.push({ owner, intern, dueDate })
  }
  return out
}

async function cleanMembers(v) {
  if (!Array.isArray(v)) return []
  const ids = [...new Set(v.map(String))].filter(validId)
  if (!ids.length) return []
  const found = await User.find({ _id: { $in: ids }, isActive: { $ne: false } }).select('_id')
  return found.map((u) => u._id)
}

// Turns a request body into fields to save. Only keys that were sent are included,
// so PATCH can update one thing without wiping the rest.
// Every named deliverable has at least one file or link.
const hasAllWork = (task) => {
  const named = (task.deliverables || []).map((name, i) => [String(name || '').trim(), i]).filter(([name]) => name)
  return named.length > 0 && named.every(([, i]) =>
    (task.submissions?.[i]?.files?.length || 0) + (task.submissions?.[i]?.links?.length || 0) > 0)
}
// A later department must add output of its own before it can send the task on.
const hasNewWork = (task, index) => {
  if (index === 0) return true
  const before = new Set(task.departments[index - 1].verifiedWork || [])
  return workKeys(task).some((key) => !before.has(key))
}
// Waiting for Client Servicing: nothing may change until they answer.
const inQc = (task) => {
  const step = (task.departments || []).find((d) => !isVerified(task, d))
  return Boolean(step) && isManagerOk(task, step)
}
// Output already approved stays fixed.
const approvedKeys = (task) =>
  new Set((task.departments || []).filter((d) => isVerified(task, d)).flatMap((d) => d.verifiedWork))

// The QC answer counts only for exactly the work it was given on.
const qcVerdict = (task) =>
  task.qc && JSON.stringify(task.qc.work) === JSON.stringify(workKeys(task)) ? task.qc.verdict : ''

// The team member the current department step was handed to ('' when the manager does it).
const stepAssignee = (task) => (task.departments || []).find((d) => !isVerified(task, d))?.assignee || ''

// A brand with a Scope of Work needs a task type from it.
async function checkTaskType(companyId, type) {
  const scope = scopeOf(await Company.findById(companyId).select('accounts'))
  if (!scope.length && !type?.service) return []
  const match = scope.find((s) => s.service === type?.service && s.platform === type?.platform)
  if (!match) throw bad('Choose a task type from the brand’s scope of work')
  return match.departments.map((name) => ({ name }))
}

// What a verification covers. Later departments may add work; removing or replacing
// anything that was verified cancels the verification.
const workKeys = (task) => (task.deliverables || []).flatMap((_, i) => [
  ...(task.submissions?.[i]?.files || []).map((n) => `${i}:f:${task.submissions[i].fileMeta?.[n]?.id || n}`),
  ...(task.submissions?.[i]?.links || []).map((u) => `${i}:l:${u}`),
])
// A department step is done once its manager passed the work and the task's origin approved it.
const isVerified = (task, d) => Boolean(d.originOk) && isManagerOk(task, d)
const isManagerOk = (task, d) => {
  if (!Array.isArray(d.verifiedWork)) return false
  const now = new Set(workKeys(task))
  return d.verifiedWork.every((key) => now.has(key))
}
// Task details belong to whoever created the task, Client Servicing and admins.
const canEditBrief = (task, user) =>
  ['admin', 'superadmin'].includes(user.role) || sameDept(deptOf(user), 'Client Servicing') ||
  String(task.createdBy?._id ?? task.createdBy ?? '') === String(user._id)
const BRIEF_FIELDS = ['title', 'taskType', 'departments', 'objective', 'description', 'dueDate', 'dueTime',
  'reminder', 'company', 'superAdmin', 'priority', 'references', 'descriptionFiles', 'deliverables',
  'deliverableMeta', 'members']
// The department the task is waiting on ('' once all have verified).
const currentDept = (task) => (task.departments || []).find((d) => !isVerified(task, d))?.name || ''

async function readFields(body = {}) {
  const f = {}

  if ('title' in body) {
    const title = text(body.title, 200)
    if (!title) throw bad('Title is required')
    f.title = title
  }
  if ('taskType' in body) {
    f.taskType = { service: text(body.taskType?.service, 100), platform: text(body.taskType?.platform, 50) }
  }
  if ('objective' in body) f.objective = text(body.objective, 2000)
  if ('description' in body) f.description = text(body.description, 10000)
  if ('dueDate' in body) f.dueDate = parseDate(body.dueDate)
  if ('dueTime' in body) {
    const t = text(body.dueTime, 5)
    if (t && !/^\d{2}:\d{2}$/.test(t)) throw bad('Finish time must look like HH:MM')
    f.dueTime = t
  }
  if ('reminder' in body) {
    const r = body.reminder || {}
    const preset = REMINDER_PRESETS.includes(r.preset) ? r.preset : 'none'
    f.reminder =
      preset === 'custom'
        ? {
          preset,
          amount: Math.max(1, Math.min(1000, Number(r.amount) || 1)),
          unit: REMINDER_UNITS.includes(r.unit) ? r.unit : 'days',
        }
        : { preset, amount: null, unit: '' }
  }
  if ('company' in body) {
    if (!validId(body.company) || !(await Company.exists({ _id: body.company }))) {
      throw bad('Choose a valid brand for this task')
    }
    f.company = body.company
  }
  if ('members' in body) f.members = await cleanMembers(body.members)
  if ('superAdmin' in body) f.superAdmin = body.superAdmin === true
  if ('references' in body) {
    f.references = { files: list(body.references?.files), links: list(body.references?.links, 1000) }
  }
  if ('descriptionFiles' in body) {
    f.descriptionFiles = { files: list(body.descriptionFiles?.files), links: list(body.descriptionFiles?.links, 1000) }
  }
  if ('deliverables' in body) f.deliverables = list(body.deliverables)
  if ('deliverableMeta' in body || 'deliverables' in body) {
    const count = ('deliverables' in body ? f.deliverables : list(body.deliverables)).length
    if ('deliverableMeta' in body) f.deliverableMeta = await cleanDeliverableMeta(body.deliverableMeta, count)
  }
  if ('competitors' in body) f.competitors = list(body.competitors)
  if ('submissions' in body) f.submissions = cleanSubmissions(body.submissions)
  if ('comments' in body) {
    f.comments = Array.isArray(body.comments) ? body.comments.slice(0, 500).map(cleanComment) : []
  }
  return f
}

const idOf = (v) => String(v?._id ?? v)

// ---------------- Work-submission rules ----------------
//  - Only the deliverable's OWNER can upload (or remove) its attachments.
//    A deliverable with no owner yet can be handled by the task owner/creator or an admin.
//  - QC is not part of the submissions: see the /:id/step route.
// Anything a person is not allowed to change is kept as it was, so a stale browser
// tab can never overwrite someone else's upload.
function applySubmissionRules(task, next, meta, user) {
  const uid = String(user._id)
  const isAdmin = user.role === 'admin'
  const isLead =
    isAdmin ||
    String(task.assignedTo?._id ?? task.assignedTo) === uid ||
    (task.createdBy && String(task.createdBy._id ?? task.createdBy) === uid)

  const known = storedFiles({ submissions: task.submissions })

  return next.map((sub, i) => {
    const prev = task.submissions?.[i] || {}
    const owner = meta?.[i]?.owner ? String(meta[i].owner) : ''

    // Without a named owner, the people of the department whose turn it is may upload too.
    const canUpload = !inQc(task) &&
      (owner ? owner === uid : isLead || sameDept(deptOf(user), currentDept(task)) || stepAssignee(task) === uid)

    // New attachments only exist if they were really uploaded (they carry a stored file id).
    const prevNames = new Set(prev.files || [])
    const claimedMeta = {}
    for (const [name, m] of Object.entries(sub.fileMeta || {})) {
      if (known.has(m.id)) claimedMeta[name] = known.get(m.id)
    }
    const approved = approvedKeys(task)
    const keptFiles = (prev.files || []).filter((n) => approved.has(`${i}:f:${prev.fileMeta?.[n]?.id || n}`))
    const keptLinks = (prev.links || []).filter((u) => approved.has(`${i}:l:${u}`))
    const files = canUpload
      ? [...new Set([...keptFiles, ...sub.files.filter((n) => prevNames.has(n) || claimedMeta[n])])]
      : prev.files || []
    const links = canUpload ? [...new Set([...keptLinks, ...sub.links])] : prev.links || []
    const fileMeta = {}
    for (const n of files) {
      const m = canUpload ? claimedMeta[n] || prev.fileMeta?.[n] : prev.fileMeta?.[n]
      if (m) fileMeta[n] = m
    }
    const keys = [...files.map((n) => `f:${n}`), ...links.map((u) => `l:${u}`)]

    const reviews = Object.fromEntries(keys.filter((k) => prev.reviews?.[k]).map((k) => [k, prev.reviews[k]]))

    return { ...sub, files, links, fileMeta, reviews }
  })
}

// Owners and interns must be able to open the task, so they join its members.
function withAssignees(task, fields) {
  const meta = fields.deliverableMeta || task.deliverableMeta || []
  const extra = meta.flatMap((m) => [m?.owner, m?.intern]).filter(Boolean).map(String)
  if (!extra.length) return fields
  const members = (fields.members || task.members || []).map(idOf)
  const ownerId = idOf(task.assignedTo)
  const merged = [...new Set([...members, ...extra])].filter((id) => id !== ownerId)
  return { ...fields, members: merged }
}

// Name + picture for the avatars on a task card (only when the user was populated).
const personOf = (u) =>
  u && typeof u === 'object' && u.name !== undefined
    ? { id: idOf(u), name: u.name, avatar: u.avatar || '' }
    : null

const PEOPLE_FIELDS = 'name avatar'
const withPeople = (query) => query.populate('assignedTo members', PEOPLE_FIELDS)

// ---------------- Workflow ----------------
// new          -> in_progress : someone clicks "Start task"
// in_progress  -> completed   : every deliverable has at least one attachment (file or link)
// completed    -> approved    : QC approved the work (after every department, if it has any)
// A revision/rejection, or removing an attachment, moves the task back a step.
export function deriveStatus(task) {
  if (task.status === 'new') return 'new'

  const required = (task.deliverables || [])
    .map((name, index) => ({ name: String(name || '').trim(), index }))
    .filter((d) => d.name)
  if (required.length === 0) return 'in_progress'

  const items = required.map(({ index }) => {
    const sub = task.submissions?.[index] || {}
    const keys = [...(sub.files || []).map((n) => `f:${n}`), ...(sub.links || []).map((u) => `l:${u}`)]
    return { keys, reviews: sub.reviews || {} }
  })

  if (items.some((d) => d.keys.length === 0)) return 'in_progress'

  // With departments, every step (manager, then task origin) has to be done.
  if (task.departments?.length) {
    if (task.departments.every((d) => isVerified(task, d))) return 'approved'
    return inQc(task) ? 'completed' : 'in_progress'
  }
  // Tasks approved under the earlier three-way review stay approved while their work is the same.
  const before = !task.qc && items.every((d) => d.keys.every((key) =>
    REVIEW_ROLES.every((role) => d.reviews[key]?.[role] === 'approved')))
  return before || qcVerdict(task) === 'approve' ? 'approved' : 'completed'
}

const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '')

export const serializeTask = (t) => ({
  id: String(t._id),
  title: t.title,
  objective: t.objective || '',
  taskType: { service: t.taskType?.service || '', platform: t.taskType?.platform || '' },
  qc: qcVerdict(t),
  // Set while a QC rejection or revision is waiting to be fixed.
  verdict: (() => {
    const answer = t.departments?.length
      ? (t.departments.find((d) => !isVerified(t, d)) || {}).decision
      : qcVerdict(t)
    return ['reject', 'revision'].includes(answer) ? answer : ''
  })(),
  departments: (t.departments || []).map((d, index) => {
    const verified = isVerified(t, d)
    return {
      name: d.name, verified, verifiedBy: verified ? d.verifiedBy : '',
      managerOk: isManagerOk(t, d), decision: d.decision || '',
      hasNewWork: hasNewWork(t, index),
      // Approved output, as `deliverable:f:name` or `deliverable:l:url`.
      fixed: !verified ? [] : (t.submissions || []).flatMap((s, i) => [
        ...(s?.files || []).filter((n) => d.verifiedWork.includes(`${i}:f:${s.fileMeta?.[n]?.id || n}`)).map((n) => `${i}:f:${n}`),
        ...(s?.links || []).filter((u) => d.verifiedWork.includes(`${i}:l:${u}`)).map((u) => `${i}:l:${u}`),
      ]),
      assignee: d.assignee || '', assigneeName: d.assigneeName || '', submitted: Boolean(d.submitted),
    }
  }),
  description: t.description || '',
  status: t.status,
  stage: t.status === 'approved' ? t.stage || '' : '',
  dueDate: iso(t.dueDate),
  publishDate: iso(t.publishDate),
  dueTime: t.dueTime || '',
  reminder: t.reminder || { preset: 'none' },
  company: t.company ? String(t.company) : '',
  assignedTo: idOf(t.assignedTo),
  createdBy: t.createdBy ? idOf(t.createdBy) : '',
  members: (t.members || []).map(idOf),
  superAdmin: Boolean(t.superAdmin),
  // Owner first, then everyone added to the task (no duplicates).
  people: [t.assignedTo, ...(t.members || [])]
    .map(personOf)
    .filter(Boolean)
    .filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i),
  references: {
    files: t.references?.files || [],
    links: t.references?.links || [],
    fileMeta: t.references?.fileMeta || {},
  },
  descriptionFiles: {
    files: t.descriptionFiles?.files || [],
    links: t.descriptionFiles?.links || [],
    fileMeta: t.descriptionFiles?.fileMeta || {},
  },
  deliverables: t.deliverables || [],
  deliverableMeta: (t.deliverables || []).map((_, i) => ({
    owner: t.deliverableMeta?.[i]?.owner || '',
    intern: t.deliverableMeta?.[i]?.intern || '',
    dueDate: t.deliverableMeta?.[i]?.dueDate || '',
  })),
  competitors: t.competitors || [],
  submissions: t.submissions || [],
  comments: t.comments || [],
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
})

// People who can be added to a task.
router.get('/team', async (req, res) => {
  const users = await User.find({ isActive: { $ne: false } }).select('name role manager employment').sort({ name: 1 })
  const list = users.map((u) => ({
    id: String(u._id),
    name: u.name,
    isIntern: u.employment?.type === 'Internship',
    department: String(u.employment?.department || '').trim(),
    // Set for department managers only, so a task can be routed to them.
    managesDepartment: isManager(u) ? u.employment.department.trim() : '',
    // Reporting Manager as set on the user's profile (older accounts may only have `manager`).
    manager: String(u.employment?.reportingManager || u.manager || ''),
  }))
  // The super admin (if switched on) is pinned first and marked special.
  const sa = superAdminConfig()
  if (sa) list.unshift({ id: 'superadmin', name: sa.name, special: true })
  res.json(list)
})

// Manager panel: the people assigned to this manager and the tasks they are on.
router.get('/department', async (req, res) => {
  if (!isManager(req.user)) return res.status(403).json({ message: 'Only department managers can open this' })
  const department = req.user.employment.department.trim()
  // The team is the people assigned to this manager, never the manager.
  const assigned = await User.find({
    _id: { $ne: req.user._id },
    $or: [
      { 'employment.reportingManager': req.user._id },
      { 'employment.reportingManager': null, manager: req.user._id },
    ],
    isActive: { $ne: false },
  }).select('name avatar role employment.department employment.designation').sort({ name: 1 })
  const users = assigned.filter((u) => canJoinTeam(u, req.user))
  // Tasks that have reached this department and wait for its verification.
  const queue = (await withPeople(
    Task.find(visibleTo(req.user)).sort({ dueDate: 1, createdAt: -1 })
  ).lean()).filter((t) => sameDept(currentDept(t), department))
  const ids = users.map((u) => u._id)
  const tasks = await withPeople(
    Task.find({ $or: [{ assignedTo: { $in: ids } }, { members: { $in: ids } }] }).sort({ dueDate: 1, createdAt: -1 })
  ).lean()
  res.json({
    department,
    members: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      avatar: u.avatar || '',
      designation: u.employment?.designation || '',
    })),
    tasks: tasks.map(serializeTask),
    queue: queue.map(serializeTask),
  })
})

// HR workforce performance: return only fields needed for employee zone calculation.
router.get('/workforce', async (req, res) => {
  const role = String(req.user.role || '').toLowerCase()

  if (!['hr', 'admin', 'superadmin'].includes(role)) {
    return res.status(403).json({ message: 'Not authorized to view workforce performance' })
  }

  const tasks = await Task.find({})
    .select('status dueDate assignedTo members deliverableMeta superAdmin')
    .lean()

  res.json(tasks.map(task => ({
    id: String(task._id),
    status: task.status,
    dueDate: iso(task.dueDate),
    assignedTo: idOf(task.assignedTo),
    members: (task.members || []).map(idOf),
    deliverableMeta: (task.deliverableMeta || []).map(item => ({
      owner: item?.owner || '',
      intern: item?.intern || '',
    })),
    superAdmin: Boolean(task.superAdmin),
  })))
})

router.get('/', async (req, res) => {
  const isAdmin = ['admin', 'superadmin'].includes(String(req.user.role || '').toLowerCase())
  const filter = isAdmin ? {} : visibleTo(req.user)
  if (req.query.company) {
    if (!validId(req.query.company)) throw bad('Invalid brand')
    filter.company = req.query.company
  }
  const tasks = await withPeople(Task.find(filter).sort({ dueDate: 1, createdAt: -1 })).lean()
  res.json(tasks.map(serializeTask))
})

// Open (not yet approved) tasks per department, across every task of the user's brands. Counts only.
// A task sits with its first unverified department; without departments, with its members' departments.
router.get('/department-load', async (req, res) => {
  const isAdmin = ['admin', 'superadmin'].includes(req.user.role)
  if (!isAdmin && !isClientServicingDept(deptOf(req.user))) {
    return res.status(403).json({ message: 'Only Client Servicing can see the team workload' })
  }
  const keys = assignedBrandKeys(req.user)
  let brands = await Company.find().select('name accounts').lean()
  if (!isAdmin) brands = brands.filter((b) => keys.includes(brandKey(b.name)))
  if (req.query.company) brands = brands.filter((b) => String(b._id) === req.query.company)

  const tasks = await Task.find({ company: { $in: brands.map((b) => b._id) } })
    .populate('members', 'employment.department').lean()

  // Keyed without case, so "Design" and "design" are one department.
  const load = new Map()
  // status is left out for a department that only needs to appear.
  const add = (name, status) => {
    const label = String(name || '').trim()
    if (!label) return
    const row = load.get(label.toLowerCase())
      || { department: label, tasks: 0, stages: { new: 0, in_progress: 0, completed: 0 } }
    if (status) {
      row.tasks += 1
      row.stages[status] += 1
    }
    load.set(label.toLowerCase(), row)
  }
  // Departments in the brands' scope of work show even when they have nothing to do.
  brands.forEach((b) => scopeOf(b).forEach((s) => s.departments.forEach((d) => add(d))))
  for (const task of tasks) {
    if (task.status === 'approved') continue
    if (task.departments?.length) {
      add(currentDept(task), task.status)
      continue
    }
    const names = [...new Set((task.members || []).map(deptOf).filter((d) => d && !isClientServicingDept(d)))]
    if (names.length) names.forEach((name) => add(name, task.status))
    else add('Unassigned', task.status)
  }
  res.json([...load.values()].sort((a, b) => a.department.localeCompare(b.department)))
})

router.get('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await withPeople(Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })).lean()
  if (!task) return res.status(404).json({ message: 'Task not found' })
  res.json(serializeTask(task))
})

router.post('/', async (req, res) => {
  if (!canCreateTask(req.user)) {
    return res.status(403).json({ message: 'Only Client Servicing, admins and the super admin can create tasks' })
  }
  const body = req.body || {}
  if (!text(body.title)) throw bad('Title is required')
  if (!body.company) throw bad('Choose a brand for this task')
  if (isBrandRestricted(req.user)) {
    const brand = validId(body.company) ? await Company.findById(body.company).select('name') : null
    if (!brand || !assignedBrandKeys(req.user).includes(brandKey(brand.name))) {
      return res.status(403).json({ message: 'This brand is not assigned to you. Ask an admin to assign it.' })
    }
  }

  const fields = await readFields(body)
  requireBrief(fields)
  fields.departments = await checkTaskType(body.company, fields.taskType)
  const draft = { assignedTo: req.user._id, members: [], deliverableMeta: [] }
  const task = await Task.create({
    ...withAssignees(draft, fields),
    assignedTo: req.user._id,
    createdBy: req.user._id,
  })
  await giveBrandToAssignees(task)
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.status(201).json(serializeTask(task))
})

router.patch('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const body = req.body || {}
  const fields = await readFields(body)
  const editor = canEditBrief(task, req.user)
  if (!editor) {
    // Others may send the whole form, but only work and comments are taken from it. A department
    // manager may also add or remove people of their own team.
    const wanted = fields.members?.map(String)
    for (const key of BRIEF_FIELDS) delete fields[key]
    const inFlow = isManager(req.user) && (task.departments || []).some((d) => sameDept(d.name, deptOf(req.user)))
    if (wanted && inFlow) {
      const team = new Set((await User.find({
        $or: [{ 'employment.reportingManager': req.user._id }, { manager: req.user._id }],
      }).select('_id')).map((u) => String(u._id)))
      const others = (task.members || []).map(idOf).filter((id) => !team.has(id))
      fields.members = [...new Set([...others, ...wanted.filter((id) => team.has(id))])]
    }
  }
  // Saving the whole Brief again must keep it complete (autosaves of work and comments don't touch it).
  if (editor && ['title', 'description', 'dueDate', 'members', 'deliverables'].every((k) => k in body)) requireBrief(fields)

  // A changed task type must be in the brand's scope. An unchanged one stays, even if the scope was edited.
  const typeChanged = fields.taskType &&
    (fields.taskType.service !== (task.taskType?.service || '') || fields.taskType.platform !== (task.taskType?.platform || ''))
  if (typeChanged) fields.departments = await checkTaskType(fields.company || task.company, fields.taskType)

  // Only the deliverable's owner, the task owner/creator or an admin may hand a
  // deliverable to an intern (or take it back).
  if (fields.deliverableMeta) {
    const isLead =
      req.user.role === 'admin' ||
      idOf(task.assignedTo) === idOf(req.user._id) ||
      (task.createdBy && idOf(task.createdBy) === idOf(req.user._id))
    fields.deliverableMeta.forEach((next, i) => {
      const prev = task.deliverableMeta?.[i] || {}
      if ((prev.intern || '') === next.intern) return
      const isDeliverableOwner = prev.owner && String(prev.owner) === idOf(req.user._id)
      if (!isLead && !isDeliverableOwner) {
        throw Object.assign(
          new Error(`Only the owner of deliverable ${i + 1} can assign an intern to it`),
          { status: 403 }
        )
      }
    })
  }

  if (fields.submissions) {
    fields.submissions = applySubmissionRules(
      task,
      fields.submissions,
      fields.deliverableMeta || task.deliverableMeta,
      req.user
    )
  }

  const filesBefore = storedFiles(task)
  // Reference files: keep the stored details only for names that are still listed.
  // The client can never invent them; they are created by the upload route.
  if (fields.references) {
    const prevMeta = task.references?.fileMeta || {}
    const fileMeta = {}
    for (const n of fields.references.files) if (prevMeta[n]) fileMeta[n] = prevMeta[n]
    fields.references = { ...fields.references, fileMeta }
  }
  if (fields.descriptionFiles) {
    const prevMeta = task.descriptionFiles?.fileMeta || {}
    const fileMeta = {}
    for (const n of fields.descriptionFiles.files) if (prevMeta[n]) fileMeta[n] = prevMeta[n]
    fields.descriptionFiles = { ...fields.descriptionFiles, fileMeta }
  }
  task.set(withAssignees(task, fields))
  // Attachments / deliverables changed: let the workflow move the task if needed.
  if ('submissions' in body || 'deliverables' in body) task.status = deriveStatus(task)
  await task.save()
  if (fields.members || fields.deliverableMeta || fields.company) await giveBrandToAssignees(task)
  if (fields.submissions || fields.references || fields.descriptionFiles) await removeUnreferenced(task._id, filesBefore, task)
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.json(serializeTask(task))
})

// "Start task": moves a New task into Work in Progress (and further, if it is already complete).
router.post('/:id/start', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  if (task.status === 'new') {
    task.status = 'in_progress'
    task.status = deriveStatus(task)
    await task.save()
  }
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.json(serializeTask(task))
})

// After approval: 'published', 'coordination' or 'finished'. Finished is final.
router.post('/:id/close', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const isAdmin = ['admin', 'superadmin'].includes(req.user.role)
  const task = await Task.findOne({ _id: req.params.id, ...(isAdmin ? {} : visibleTo(req.user)) })
  if (!task) return res.status(404).json({ message: 'Task not found' })
  if (!isAdmin && !canEditBrief(task, req.user)) {
    return res.status(403).json({ message: 'Only the task creator or Client Servicing can do this' })
  }
  const stage = req.body?.stage
  if (!['published', 'coordination', 'finished'].includes(stage)) throw bad('Unknown action')
  if (task.status !== 'approved') throw bad('The task must be approved first')
  if (task.stage === 'finished') throw bad('This task is already finished')

  if (stage === 'published') {
    const date = String(req.body.date || '')
    const day = new Date(`${date}T00:00:00Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime())) throw bad('Choose a publish date')
    task.publishDate = day
  }
  task.stage = stage
  await task.save()
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.json(serializeTask(task))
})

// The current department step: the manager hands it to a team member ('assign'), the member
// sends it for the manager's QC ('submit'), or the manager sends it back ('return').
router.post('/:id/step', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const isAdmin = ['admin', 'superadmin'].includes(req.user.role)
  const task = await Task.findOne({ _id: req.params.id, ...(isAdmin ? {} : visibleTo(req.user)) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const departments = task.departments || []
  // No departments: the task origin gives the QC answer on the finished work.
  if (!departments.length && ['approve', 'revision', 'reject'].includes(req.body?.action)) {
    if (!canEditBrief(task, req.user)) {
      return res.status(403).json({ message: 'Only the task creator or Client Servicing can do QC' })
    }
    if (!['completed', 'approved'].includes(deriveStatus(task))) throw bad('Attach every deliverable first')
    task.qc = { verdict: req.body.action, work: workKeys(task), by: req.user.name }
    task.status = deriveStatus(task)
    await task.save()
    await task.populate('assignedTo members', PEOPLE_FIELDS)
    return res.json(serializeTask(task))
  }
  const index = departments.findIndex((d) => !isVerified(task, d))
  const noFlow = !departments.length && req.body?.action === 'assign' && isManager(req.user)
  if (noFlow) {
    const member = validId(req.body.userId) && await User.findOne({
      _id: req.body.userId, isActive: { $ne: false },
      $or: [{ 'employment.reportingManager': req.user._id }, { manager: req.user._id }],
    }).select('_id')
    if (!member) throw bad('Choose someone from your own team')
    task.members = [...new Set([...(task.members || []).map(idOf), String(member._id)])]
    await task.save()
    await giveBrandToAssignees(task)
    await task.populate('assignedTo members', PEOPLE_FIELDS)
    return res.json(serializeTask(task))
  }
  if (index < 0) return res.status(400).json({ message: 'No department step is waiting on this task' })
  const step = { ...departments[index] }
  const leads = isAdmin || (isManager(req.user) && sameDept(deptOf(req.user), step.name))
  const { action, userId } = req.body || {}

  if (action === 'assign') {
    if (!leads) return res.status(403).json({ message: `Only the ${step.name} manager can assign this` })
    // A manager picks from their own team; an admin from the department's people.
    const member = validId(userId) && await User.findOne({
      _id: userId, isActive: { $ne: false },
      ...(isAdmin ? {} : { $or: [{ 'employment.reportingManager': req.user._id }, { manager: req.user._id }] }),
    }).select('name employment.department')
    if (!member || (isAdmin && !sameDept(deptOf(member), step.name))) {
      throw bad(isAdmin ? `Choose someone from ${step.name}` : 'Choose someone from your own team')
    }
    Object.assign(step, { assignee: String(member._id), assigneeName: member.name, submitted: false })
    task.members = [...new Set([...(task.members || []).map(idOf), String(member._id)])]
  } else if (action === 'submit') {
    if (step.assignee !== String(req.user._id)) {
      return res.status(403).json({ message: 'Only the assigned team member can send this for QC' })
    }
    if (task.status === 'new' || !hasAllWork(task)) throw bad('Start the task and attach every deliverable first')
    if (!hasNewWork(task, index)) throw bad(`Upload the ${step.name} output first`)
    step.submitted = true
  } else if (action === 'return') {
    if (!leads) return res.status(403).json({ message: `Only the ${step.name} manager can send this back` })
    step.submitted = false
  } else if (['approve', 'revision', 'reject'].includes(action)) {
    // The task origin's answer on work the department manager has passed.
    if (!canEditBrief(task, req.user)) {
      return res.status(403).json({ message: 'Only the task creator or Client Servicing can decide this' })
    }
    if (!isManagerOk(task, step)) throw bad('The department manager has not approved this work yet')
    if (action === 'approve') Object.assign(step, { originOk: true, decision: '' })
    // Revision or rejection sends the work back to the same department.
    else Object.assign(step, { originOk: false, decision: action, verifiedBy: '', verifiedWork: null, submitted: false })
  } else {
    throw bad('Unknown action')
  }

  task.departments = departments.map((d, i) => (i === index ? step : d))
  task.status = deriveStatus(task)
  await task.save()
  if (action === 'assign') await giveBrandToAssignees(task)
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.json(serializeTask(task))
})

// A department signs off the submitted work. Departments verify one after another.
router.post('/:id/verify', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const isAdmin = ['admin', 'superadmin'].includes(req.user.role)
  const task = await Task.findOne({ _id: req.params.id, ...(isAdmin ? {} : visibleTo(req.user)) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const departments = task.departments || []
  const index = departments.findIndex((d) => d.name === req.body?.department)
  if (index < 0) return res.status(400).json({ message: 'This department is not part of the task' })
  const own = isManager(req.user) &&
    req.user.employment.department.trim().toLowerCase() === departments[index].name.toLowerCase()
  if (!isAdmin && !own) {
    return res.status(403).json({ message: `Only the ${departments[index].name} manager can verify this` })
  }
  if (task.status === 'new' || !hasAllWork(task)) {
    return res.status(400).json({ message: 'Start the task and attach every deliverable first' })
  }
  if (!hasNewWork(task, index)) {
    return res.status(400).json({ message: `Upload the ${departments[index].name} output first` })
  }
  if (!departments.slice(0, index).every((d) => isVerified(task, d))) {
    return res.status(400).json({ message: 'An earlier department has not verified yet' })
  }
  if (isManagerOk(task, departments[index])) {
    return res.status(400).json({ message: 'Already sent to the task origin for approval' })
  }
  if (departments[index].assignee && !departments[index].submitted) {
    return res.status(400).json({ message: 'The team member has not sent this for QC yet' })
  }
  task.departments = departments.map((d, i) =>
    i === index ? { ...d, verifiedBy: req.user.name, verifiedWork: workKeys(task), originOk: false, decision: '' } : d)
  task.status = deriveStatus(task)
  await task.save()
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.json(serializeTask(task))
})

// Upload one work file for a deliverable. Only that deliverable's owner may do this
// (see applySubmissionRules); the file is stored on the server so everyone on the task can preview it.
router.post(
  '/:id/files',
  (req, res, next) =>
    fileUpload.single('file')(req, res, (err) => {
      if (!err) return next()
      err.status = 400
      if (err.code === 'LIMIT_FILE_SIZE') err.message = `File is too large (max ${MAX_UPLOAD_MB} MB)`
      next(err)
    }),
  async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
    const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
    if (!task) return res.status(404).json({ message: 'Task not found' })
    if (!req.file) throw bad('Choose a file to upload')

    const i = Number(req.body?.deliverable)
    if (!Number.isInteger(i) || i < 0 || i >= (task.deliverables || []).length) {
      throw bad('Unknown deliverable')
    }
    if (task.status === 'new') throw bad('Start the task before uploading work')

    const uid = String(req.user._id)
    const owner = task.deliverableMeta?.[i]?.owner ? String(task.deliverableMeta[i].owner) : ''
    const isLead =
      req.user.role === 'admin' ||
      idOf(task.assignedTo) === uid ||
      (task.createdBy && idOf(task.createdBy) === uid)
    if (inQc(task)) throw bad('This task is in QC. Wait for the answer before changing the output.')
    if (owner ? owner !== uid : !(isLead || sameDept(deptOf(req.user), currentDept(task)) || stepAssignee(task) === uid)) {
      return res.status(403).json({ message: 'Only the owner of this deliverable can upload attachments' })
    }

    const original = readableName(req.file.originalname)
    const ext = path.extname(original).toLowerCase()
    const mime = FILE_TYPES[ext]
    if (!mime) throw bad(`This file type is not allowed (${ext || 'no extension'})`)

    const subs = Array.from({ length: task.deliverables.length }, (_, k) => ({
      files: [],
      links: [],
      fileMeta: {},
      reviews: {},
      comments: {},
      ...(task.submissions?.[k] || {}),
    }))
    const sub = subs[i]
    sub.fileMeta = { ...(sub.fileMeta || {}) }

    // Same name twice in one deliverable: "report.pdf" -> "report (2).pdf"
    let name = original
    for (let n = 2; sub.files.includes(name); n += 1) {
      name = `${path.basename(original, path.extname(original))} (${n})${path.extname(original)}`
    }

    const meta = { id: crypto.randomUUID(), ext, mime, size: req.file.size, uploadedAt: new Date() }
    await fs.mkdir(path.join(UPLOAD_ROOT, String(task._id)), { recursive: true })
    await fs.writeFile(filePath(task._id, meta), req.file.buffer)

    sub.files = [...sub.files, name]
    sub.fileMeta[name] = meta
    task.submissions = subs
    task.markModified('submissions')
    task.status = deriveStatus(task)
    await task.save()
    await task.populate('assignedTo members', PEOPLE_FIELDS)
    res.status(201).json({ name, task: serializeTask(task) })
  }
)

// Upload one reference file for the Brief. Anyone who can edit the task's Brief may add them.
// A name that is already listed without a stored file (older tasks, or a task that was just
// created with its reference names) is filled in instead of being added twice.
router.post(
  '/:id/reference-files',
  (req, res, next) =>
    fileUpload.single('file')(req, res, (err) => {
      if (!err) return next()
      err.status = 400
      if (err.code === 'LIMIT_FILE_SIZE') err.message = `File is too large (max ${MAX_UPLOAD_MB} MB)`
      next(err)
    }),
  async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
    const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
    if (!task) return res.status(404).json({ message: 'Task not found' })
    if (!canEditBrief(task, req.user)) {
      return res.status(403).json({ message: 'Only the task creator or Client Servicing can change task details' })
    }
    if (!req.file) throw bad('Choose a file to upload')

    const original = readableName(req.file.originalname)
    const ext = path.extname(original).toLowerCase()
    const mime = FILE_TYPES[ext]
    if (!mime) throw bad(`This file type is not allowed (${ext || 'no extension'})`)

    const files = [...(task.references?.files || [])]
    const fileMeta = { ...(task.references?.fileMeta || {}) }

    // Same name twice: "brief.pdf" -> "brief (2).pdf"
    let name = original
    if (!(files.includes(name) && !fileMeta[name])) {
      for (let n = 2; files.includes(name); n += 1) {
        name = `${path.basename(original, path.extname(original))} (${n})${path.extname(original)}`
      }
    }

    const meta = { id: crypto.randomUUID(), ext, mime, size: req.file.size, uploadedAt: new Date() }
    await fs.mkdir(path.join(UPLOAD_ROOT, String(task._id)), { recursive: true })
    await fs.writeFile(filePath(task._id, meta), req.file.buffer)

    if (!files.includes(name)) files.push(name)
    fileMeta[name] = meta
    task.references = { files, links: task.references?.links || [], fileMeta }
    task.markModified('references')
    await task.save()
    await task.populate('assignedTo members', PEOPLE_FIELDS)
    res.status(201).json({ name, task: serializeTask(task) })
  }
)

// Upload one file attached to the task description. Same rules as the reference files.
router.post(
  '/:id/description-files',
  (req, res, next) =>
    fileUpload.single('file')(req, res, (err) => {
      if (!err) return next()
      err.status = 400
      if (err.code === 'LIMIT_FILE_SIZE') err.message = `File is too large (max ${MAX_UPLOAD_MB} MB)`
      next(err)
    }),
  async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
    const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
    if (!task) return res.status(404).json({ message: 'Task not found' })
    if (!canEditBrief(task, req.user)) {
      return res.status(403).json({ message: 'Only the task creator or Client Servicing can change task details' })
    }
    if (!req.file) throw bad('Choose a file to upload')

    const original = readableName(req.file.originalname)
    const ext = path.extname(original).toLowerCase()
    const mime = FILE_TYPES[ext]
    if (!mime) throw bad(`This file type is not allowed (${ext || 'no extension'})`)

    const files = [...(task.descriptionFiles?.files || [])]
    const fileMeta = { ...(task.descriptionFiles?.fileMeta || {}) }

    // A name already listed without a stored file (task just created with its names) is filled in.
    let name = original
    if (!(files.includes(name) && !fileMeta[name])) {
      for (let n = 2; files.includes(name); n += 1) {
        name = `${path.basename(original, path.extname(original))} (${n})${path.extname(original)}`
      }
    }

    const meta = { id: crypto.randomUUID(), ext, mime, size: req.file.size, uploadedAt: new Date() }
    await fs.mkdir(path.join(UPLOAD_ROOT, String(task._id)), { recursive: true })
    await fs.writeFile(filePath(task._id, meta), req.file.buffer)

    if (!files.includes(name)) files.push(name)
    fileMeta[name] = meta
    task.descriptionFiles = { files, links: task.descriptionFiles?.links || [], fileMeta }
    task.markModified('descriptionFiles')
    await task.save()
    await task.populate('assignedTo members', PEOPLE_FIELDS)
    res.status(201).json({ name, task: serializeTask(task) })
  }
)

// Preview / download a stored work file. ?download=1 forces a download.
router.get('/:id/files/:fileId', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  let found = null
  for (const [name, meta] of Object.entries(task.references?.fileMeta || {})) {
    if (meta?.id === req.params.fileId && (task.references?.files || []).includes(name)) found = { name, meta }
  }
  for (const [name, meta] of Object.entries(task.descriptionFiles?.fileMeta || {})) {
    if (meta?.id === req.params.fileId && (task.descriptionFiles?.files || []).includes(name)) found = { name, meta }
  }
  for (const sub of task.submissions || []) {
    for (const [name, meta] of Object.entries(sub?.fileMeta || {})) {
      if (meta?.id === req.params.fileId && (sub.files || []).includes(name)) found = { name, meta }
    }
  }
  if (!found) return res.status(404).json({ message: 'File not found' })

  const download = req.query.download === '1'
  res.setHeader('Content-Type', FILE_TYPES[found.meta.ext] || 'application/octet-stream')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'private, max-age=300')
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(found.name)}`
  )
  res.sendFile(filePath(task._id, found.meta), (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: 'The file is no longer on the server' })
  })
})

// Drag and drop between boxes.
//  - Backwards (e.g. Completed -> New): allowed, but the caller must send confirm: true.
//  - Forwards: allowed only when the work really is at that stage (see deriveStatus).
const RANK = { new: 0, in_progress: 1, completed: 2, approved: 3 }
const STAGE_LABEL = { new: 'New', in_progress: 'Work in Progress', completed: 'Completed', approved: 'Approved' }

// Going backwards resets the work so it matches the stage the task lands in.
//  - New              : everything is wiped (attachments, approvals, comments); it must be started again.
//  - Work in Progress : attachments and approvals are wiped; comments stay.
//  - Completed        : only the approvals are wiped; attachments stay.
const clearReviews = (subs) => (subs || []).map((s) => ({ ...(s || {}), reviews: {} }))

function resetForStage(task, to) {
  if (to === 'new') {
    task.submissions = []
    task.comments = []
  } else if (to === 'in_progress') {
    task.submissions = []
  } else if (to === 'completed') {
    task.submissions = clearReviews(task.submissions)
    // Reopen QC: the task's own answer, or the last department's origin approval.
    task.qc = null
    task.departments = (task.departments || []).map((d, i, all) => (i === all.length - 1 ? { ...d, originOk: false } : d))
  }
}

router.post('/:id/move', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const to = req.body?.status
  if (!Object.hasOwn(RANK, to)) throw bad('Invalid status')
  const from = task.status
  const filesBefore = storedFiles(task)

  if (to !== from) {
    if (RANK[to] < RANK[from]) {
      if (req.body?.confirm !== true) {
        return res.status(409).json({
          needsConfirm: true,
          message: `This task is ${STAGE_LABEL[from]}. Confirm to move it back to ${STAGE_LABEL[to]}.`,
        })
      }
      resetForStage(task, to)
      task.status = to
    } else {
      // Moving forward starts the task, then checks the work supports the target stage.
      task.status = 'in_progress'
      const reached = deriveStatus(task)
      if (RANK[reached] < RANK.completed && RANK[to] >= RANK.completed) {
        throw bad('Attach work to every deliverable before moving this task to Completed.')
      }
      if (RANK[to] > RANK[reached]) {
        throw bad('QC must approve the work before this task can be Approved.')
      }
      task.status = to
    }
    await task.save()
    await removeUnreferenced(task._id, filesBefore, task)
  }

  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.json(serializeTask(task))
})

router.delete('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  // Only the owner/creator (or an admin) may delete; people who were just added may not.
  const filter =
    req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }] }
  const task = await Task.findOneAndDelete(filter)
  if (!task) return res.status(404).json({ message: 'Task not found' })
  await fs.rm(path.join(UPLOAD_ROOT, String(task._id)), { recursive: true, force: true }).catch(() => { })
  res.json({ message: 'Task deleted' })
})

export default router
