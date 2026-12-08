import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import Company from '../models/Company.js'

// Mounted under /api/admin/companies (after protect + adminOnly).
const router = Router()

const MAX_LOGO = 1024 * 1024 // 1 MB
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO, files: 1 },
  fileFilter: (req, file, cb) =>
    IMAGE_TYPES.includes(file.mimetype) ? cb(null, true) : cb(new Error('Logo must be a JPG, PNG or WEBP image')),
})

const uploadLogo = (req, res, next) =>
  upload.single('logo')(req, res, (err) => {
    if (!err) return next()
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Logo must be smaller than 1 MB' : err.message
    res.status(400).json({ message })
  })

const toDataUrl = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`
const keyOf = (name) => name.trim().toLowerCase().replace(/\s+/g, ' ')
const serialize = (c) => ({
  id: c._id,
  name: c.name,
  email: c.email || '',
  logo: c.logo || '',
  createdAt: c.createdAt,
})
const validId = (id) => mongoose.isValidObjectId(id)

router.get('/', async (req, res) => {
  const list = await Company.find().sort({ name: 1 })
  res.json(list.map(serialize))
})

router.post('/', uploadLogo, async (req, res) => {
  const name = String(req.body?.name || '').trim()
  const email = String(req.body?.email || '').trim().toLowerCase()
  if (!name) return res.status(400).json({ message: 'Company name is required' })
  if (name.length > 60) return res.status(400).json({ message: 'Company name is too long (max 60)' })
  if (email && !EMAIL_RE.test(email)) return res.status(400).json({ message: 'Enter a valid email address' })

  const nameKey = keyOf(name)
  if (await Company.exists({ nameKey })) {
    return res.status(409).json({ message: 'A company with this name already exists' })
  }
  const company = await Company.create({
    name,
    nameKey,
    email,
    logo: req.file ? toDataUrl(req.file) : '',
  })
  res.status(201).json(serialize(company))
})

router.patch('/:id', uploadLogo, async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid company id' })
  const company = await Company.findById(id)
  if (!company) return res.status(404).json({ message: 'Company not found' })

  const { name, email, removeLogo } = req.body || {}
  if (name !== undefined) {
    const clean = String(name).trim()
    if (!clean) return res.status(400).json({ message: 'Company name is required' })
    if (clean.length > 60) return res.status(400).json({ message: 'Company name is too long (max 60)' })
    const nameKey = keyOf(clean)
    if (await Company.exists({ nameKey, _id: { $ne: company._id } })) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }
    company.name = clean
    company.nameKey = nameKey
  }
  if (email !== undefined) {
    const clean = String(email).trim().toLowerCase()
    if (clean && !EMAIL_RE.test(clean)) return res.status(400).json({ message: 'Enter a valid email address' })
    company.email = clean
  }
  if (req.file) company.logo = toDataUrl(req.file)
  else if (removeLogo === 'true' || removeLogo === true) company.logo = ''

  await company.save()
  res.json(serialize(company))
})

router.delete('/:id', async (req, res) => {
  const { id } = req.params
  if (!validId(id)) return res.status(400).json({ message: 'Invalid company id' })
  const company = await Company.findByIdAndDelete(id)
  if (!company) return res.status(404).json({ message: 'Company not found' })
  res.json({ message: 'Company deleted' })
})

export default router
