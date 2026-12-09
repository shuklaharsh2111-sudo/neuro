import { Router } from 'express'
import mongoose from 'mongoose'
import Task from '../models/Task.js'
import User from '../models/User.js'
import Company from '../models/Company.js'
import { protect } from '../middleware/auth.js'

const router = Router()
router.use(protect)

const REVIEW_ROLES = ['qc', 'mgmt', 'client']
const REVIEW_STATES = ['approved', 'rejected', 'revision']
const REMINDER_PRESETS = ['none', 'on_due', '15m', '30m', '60m', '1d', '2d', '1w', 'custom']
const REMINDER_UNITS = ['minutes', 'hours', 'days', 'weeks', 'months']

const bad = (message) => Object.assign(new Error(message), { status: 400 })
const validId = (id) => mongoose.isValidObjectId(id)

// A user sees tasks they own, created, or were added to.
const visibleTo = (user) => ({
  $or: [{ assignedTo: user._id }, { createdBy: user._id }, { members: user._id }],
})

const text = (v, max = 500) => String(v ?? '').trim().slice(0, max)
const list = (v, max = 500) => (Array.isArray(v) ? v.slice(0, 50).map((x) => text(x, max)) : [])

// 'YYYY-MM-DD' (or empty) -> Date at UTC midnight / null.
function parseDate(v) {
  if (v === '' || v == null) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw bad('Due date must look like YYYY-MM-DD')
  const d = new Date(`${v}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) throw bad('Due date is not a valid date')
  return d
}

function cleanReviews(value) {
  const out = {}
  if (!value || typeof value !== 'object') return out
  for (const [key, perRole] of Object.entries(value).slice(0, 100)) {
    const row = {}
    for (const role of REVIEW_ROLES) {
      if (REVIEW_STATES.includes(perRole?.[role])) row[role] = perRole[role]
    }
    out[text(key, 600)] = row
  }
  return out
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
    return {
      files: list(s?.files),
      links: list(s?.links, 1000),
      reviews: cleanReviews(s?.reviews),
      comments,
    }
  })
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
async function readFields(body = {}) {
  const f = {}

  if ('title' in body) {
    const title = text(body.title, 200)
    if (!title) throw bad('Title is required')
    f.title = title
  }
  if ('description' in body) f.description = text(body.description, 10000)
  if ('dueDate' in body) f.dueDate = parseDate(body.dueDate)
  if ('dueTime' in body) {
    const t = text(body.dueTime, 5)
    if (t && !/^\d{2}:\d{2}$/.test(t)) throw bad('Due time must look like HH:MM')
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
  if ('references' in body) {
    f.references = { files: list(body.references?.files), links: list(body.references?.links, 1000) }
  }
  if ('deliverables' in body) f.deliverables = list(body.deliverables)
  if ('competitors' in body) f.competitors = list(body.competitors)
  if ('submissions' in body) f.submissions = cleanSubmissions(body.submissions)
  if ('comments' in body) {
    f.comments = Array.isArray(body.comments) ? body.comments.slice(0, 500).map(cleanComment) : []
  }
  return f
}

const idOf = (v) => String(v?._id ?? v)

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
// completed    -> approved    : QC, Management and the Client approved every attachment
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

  const allApproved = items.every((d) =>
    d.keys.every((key) => REVIEW_ROLES.every((role) => d.reviews[key]?.[role] === 'approved'))
  )
  return allApproved ? 'approved' : 'completed'
}

const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '')

export const serializeTask = (t) => ({
  id: String(t._id),
  title: t.title,
  description: t.description || '',
  status: t.status,
  dueDate: iso(t.dueDate),
  dueTime: t.dueTime || '',
  reminder: t.reminder || { preset: 'none' },
  company: t.company ? String(t.company) : '',
  assignedTo: idOf(t.assignedTo),
  createdBy: t.createdBy ? idOf(t.createdBy) : '',
  members: (t.members || []).map(idOf),
  // Owner first, then everyone added to the task (no duplicates).
  people: [t.assignedTo, ...(t.members || [])]
    .map(personOf)
    .filter(Boolean)
    .filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i),
  references: { files: t.references?.files || [], links: t.references?.links || [] },
  deliverables: t.deliverables || [],
  competitors: t.competitors || [],
  submissions: t.submissions || [],
  comments: t.comments || [],
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
})

// People who can be added to a task.
router.get('/team', async (req, res) => {
  const users = await User.find({ isActive: { $ne: false } }).select('name').sort({ name: 1 })
  res.json(users.map((u) => ({ id: String(u._id), name: u.name })))
})

router.get('/', async (req, res) => {
  const filter = visibleTo(req.user)
  if (req.query.company) {
    if (!validId(req.query.company)) throw bad('Invalid brand')
    filter.company = req.query.company
  }
  const tasks = await withPeople(Task.find(filter).sort({ dueDate: 1, createdAt: -1 })).lean()
  res.json(tasks.map(serializeTask))
})

router.get('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await withPeople(Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })).lean()
  if (!task) return res.status(404).json({ message: 'Task not found' })
  res.json(serializeTask(task))
})

router.post('/', async (req, res) => {
  const body = req.body || {}
  if (!text(body.title)) throw bad('Title is required')
  if (!body.company) throw bad('Choose a brand for this task')

  const fields = await readFields(body)
  const task = await Task.create({
    ...fields,
    assignedTo: req.user._id,
    createdBy: req.user._id,
  })
  await task.populate('assignedTo members', PEOPLE_FIELDS)
  res.status(201).json(serializeTask(task))
})

router.patch('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const body = req.body || {}
  task.set(await readFields(body))
  // Attachments / deliverables changed: let the workflow move the task if needed.
  if ('submissions' in body || 'deliverables' in body) task.status = deriveStatus(task)
  await task.save()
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
  }
}

router.post('/:id/move', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Task not found' })
  const task = await Task.findOne({ _id: req.params.id, ...visibleTo(req.user) })
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const to = req.body?.status
  if (!Object.hasOwn(RANK, to)) throw bad('Invalid status')
  const from = task.status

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
        throw bad('QC, Management and the Client must approve every attachment before this task can be Approved.')
      }
      task.status = to
    }
    await task.save()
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
  res.json({ message: 'Task deleted' })
})

export default router
