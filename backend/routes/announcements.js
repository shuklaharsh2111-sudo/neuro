import { Router } from 'express'
import mongoose from 'mongoose'
import Announcement from '../models/Announcement.js'
import User from '../models/User.js'
import { protect, adminOnly } from '../middleware/auth.js'
import upload from '../middleware/upload.js'
import cloudinary from '../config/cloudinary.js'

// Mounted under /api/announcements.
//   everyone:  GET /feed, POST /:id/read
//   admins:    GET /, POST /, POST /upload, PATCH /:id, DELETE /:id
const router = Router()
router.use(protect)

const ROLES = ['user', 'hr', 'admin']
const PRIORITIES = ['normal', 'important', 'urgent']
const STATUSES = ['draft', 'published', 'archived']
const AUDIENCES = ['everyone', 'roles', 'users']
const RANK = { urgent: 3, important: 2, normal: 1 }
const validId = (id) => mongoose.isValidObjectId(id)

const canView = (a, user) => {
  if (a.audienceType === 'everyone') return true
  if (a.audienceType === 'roles') return a.audienceRoles.includes(user.role)
  return a.audienceUsers.some((id) => String(id) === String(user._id))
}

const asArray = (v) => (Array.isArray(v) ? v : [])
const MAX_ATTACHMENTS = 10

// Keep only the fields we store, and only links that point at our uploads.
function parseAttachments(value) {
  const list = asArray(value)
  if (list.length > MAX_ATTACHMENTS) throw new Error(`You can attach up to ${MAX_ATTACHMENTS} files`)
  return list.map((f) => {
    const name = String(f?.name || '').trim().slice(0, 255)
    const url = String(f?.url || '').trim()
    if (!name || !/^https:\/\//i.test(url)) throw new Error('Invalid attachment')
    return {
      name,
      url,
      publicId: String(f.publicId || ''),
      resourceType: String(f.resourceType || ''),
      mimeType: String(f.mimeType || ''),
      size: Number(f.size) || 0,
    }
  })
}

const attachmentView = (a) =>
  (a.attachments || []).map((f) => ({
    name: f.name,
    url: f.url,
    mimeType: f.mimeType,
    size: f.size,
  }))

// Validate + normalise a request body into announcement fields.
function parseBody(body = {}) {
  const title = String(body.title || '').trim()
  const description = String(body.description || '').trim()
  if (!title) throw new Error('Title is required')
  if (!description) throw new Error('Description is required')
  if (title.length > 200) throw new Error('Title is too long (max 200)')

  const priority = body.priority || 'normal'
  if (!PRIORITIES.includes(priority)) throw new Error('Invalid priority')

  const audienceType = body.audienceType || 'everyone'
  if (!AUDIENCES.includes(audienceType)) throw new Error('Invalid audience')
  const audienceRoles = asArray(body.audienceRoles)
  const audienceUsers = asArray(body.audienceUsers)
  if (audienceType === 'roles') {
    if (!audienceRoles.length) throw new Error('Select at least one role')
    if (audienceRoles.some((r) => !ROLES.includes(r))) throw new Error('Invalid audience role')
  }
  if (audienceType === 'users') {
    if (!audienceUsers.length) throw new Error('Select at least one person')
    if (audienceUsers.some((id) => !validId(id))) throw new Error('Invalid person selected')
  }

  const publishAt = body.publishAt ? new Date(body.publishAt) : new Date()
  const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null
  if (Number.isNaN(publishAt.getTime())) throw new Error('Invalid publish date')
  if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new Error('Invalid expiry date')
  if (expiresAt && expiresAt <= publishAt) throw new Error('Expiry must be after the publish time')

  const status = body.status || 'published'
  if (!STATUSES.includes(status)) throw new Error('Invalid status')

  return {
    title,
    description,
    priority,
    audienceType,
    audienceRoles: audienceType === 'roles' ? audienceRoles : [],
    audienceUsers: audienceType === 'users' ? audienceUsers : [],
    publishAt,
    expiresAt,
    status,
    attachments: parseAttachments(body.attachments),
  }
}

const adminView = (a) => ({
  id: a._id,
  title: a.title,
  description: a.description,
  priority: a.priority,
  audienceType: a.audienceType,
  audienceRoles: a.audienceRoles,
  audienceUsers: a.audienceUsers.map(String),
  publishAt: a.publishAt,
  expiresAt: a.expiresAt,
  status: a.status,
  creatorName: a.creatorName,
  attachments: attachmentView(a),
  readCount: a.readBy.length,
  createdAt: a.createdAt,
})

/* ------------------------------ everyone ------------------------------ */

router.get('/feed', async (req, res) => {
  const now = new Date()
  const list = await Announcement.find({
    status: 'published',
    publishAt: { $lte: now },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  }).sort({ publishAt: -1 })

  const mine = String(req.user._id)
  const feed = list
    .filter((a) => canView(a, req.user))
    .sort((a, b) => RANK[b.priority] - RANK[a.priority] || b.publishAt - a.publishAt)
    .map((a) => ({
      id: a._id,
      title: a.title,
      description: a.description,
      priority: a.priority,
      publishAt: a.publishAt,
      expiresAt: a.expiresAt,
      creatorName: a.creatorName,
      attachments: attachmentView(a),
      isRead: a.readBy.some((r) => String(r.user) === mine),
    }))
  res.json(feed)
})

router.post('/:id/read', async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid announcement id' })
  await Announcement.updateOne(
    { _id: id, 'readBy.user': { $ne: req.user._id } },
    { $push: { readBy: { user: req.user._id, readAt: new Date() } } }
  )
  res.json({ message: 'Marked as read' })
})

/* ------------------------------- admins ------------------------------- */

router.get('/', adminOnly, async (req, res) => {
  const list = await Announcement.find().sort({ createdAt: -1 })
  res.json(list.map(adminView))
})

// Upload one attachment (image, PDF or Word file, max 10 MB). Public link so
// every recipient of the announcement can open it.
router.post(
  '/upload',
  adminOnly,
  (req, res, next) =>
    upload.single('file')(req, res, (err) => {
      if (err) return res.status(400).json({ message: err.message || 'Upload failed' })
      next()
    }),
  async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Please select a file' })
    const isImage = req.file.mimetype.startsWith('image/')
    try {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            { folder: 'neuro/announcements', resource_type: isImage ? 'image' : 'raw' },
            (error, out) => (error ? reject(error) : resolve(out))
          )
          .end(req.file.buffer)
      })
      res.status(201).json({
        name: req.file.originalname,
        url: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type,
        mimeType: req.file.mimetype,
        size: req.file.size,
      })
    } catch {
      res.status(500).json({ message: 'File upload failed. Please try again.' })
    }
  }
)

router.post('/', adminOnly, async (req, res) => {
  let data
  try {
    data = parseBody(req.body)
  } catch (err) {
    return res.status(400).json({ message: err.message })
  }
  if (data.audienceType === 'users' && (await User.countDocuments({ _id: { $in: data.audienceUsers } })) !== data.audienceUsers.length) {
    return res.status(400).json({ message: 'One of the selected people no longer exists' })
  }
  const a = await Announcement.create({ ...data, createdBy: req.user._id, creatorName: req.user.name })
  res.status(201).json(adminView(a))
})

router.patch('/:id', adminOnly, async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid announcement id' })
  const a = await Announcement.findById(id)
  if (!a) return res.status(404).json({ message: 'Announcement not found' })

  // Quick status change (publish / archive) sends only { status }.
  const merged = Object.keys(req.body || {}).length === 1 && req.body.status
    ? { ...adminView(a), audienceUsers: a.audienceUsers, attachments: a.attachments.map((f) => f.toObject()), status: req.body.status }
    : req.body
  let data
  try {
    data = parseBody(merged)
  } catch (err) {
    return res.status(400).json({ message: err.message })
  }
  a.set(data)
  await a.save()
  res.json(adminView(a))
})

router.delete('/:id', adminOnly, async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid announcement id' })
  const a = await Announcement.findByIdAndDelete(id)
  if (!a) return res.status(404).json({ message: 'Announcement not found' })
  res.json({ message: 'Announcement deleted' })
})

export default router
