
import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import Company from '../models/Company.js'

const router = Router()

const MAX_LOGO = 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO, files: 1 },
  fileFilter: (req, file, cb) =>
    IMAGE_TYPES.includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Logo must be a JPG, PNG or WEBP image')),
})

const uploadLogo = (req, res, next) =>
  upload.single('logo')(req, res, err => {
    if (!err) return next()
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Logo must be smaller than 1 MB'
      : err.message
    res.status(400).json({ message })
  })

const toDataUrl = file =>
  `data:${file.mimetype};base64,${file.buffer.toString('base64')}`

const keyOf = name =>
  name.trim().toLowerCase().replace(/\s+/g, ' ')

const validId = id => mongoose.isValidObjectId(id)

const parseData = req => {
  if (!req.body?.data) return req.body || {}

  try {
    return typeof req.body.data === 'string'
      ? JSON.parse(req.body.data)
      : req.body.data
  } catch {
    throw new Error('Invalid questionnaire data')
  }
}

const serialize = c => ({
  id: c._id.toString(),
  name: c.name,
  nameKey: c.nameKey,
  email: c.email || '',
  industry: c.industry || '',
  sector: c.sector || '',
  website: c.website || '',
  accountType: c.accountType || 'Retainer',
  accounts: c.accounts || [],
  statutoryBilling: c.statutoryBilling || {},
  pocDetails: c.pocDetails || {},
  ownership: c.ownership || {},
  brandAssets: c.brandAssets || {},
  logo: c.logo || '',
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
})

const cleanPayload = data => {
  const name = String(data.name || '').trim()
  const email = String(data.email || '').trim().toLowerCase()

  if (!name) throw new Error('Company name is required')
  if (name.length > 60) throw new Error('Company name is too long (max 60)')
  if (email && !EMAIL_RE.test(email)) throw new Error('Enter a valid email address')

  return {
    ...data,
    name,
    email,
    industry: data.industry || '',
    sector: data.sector || '',
    website: data.website || '',
    accountType: ['Retainer', 'Project', 'Mixed'].includes(data.accountType)
      ? data.accountType
      : 'Retainer',
    accounts: Array.isArray(data.accounts) ? data.accounts : [],
    statutoryBilling: data.statutoryBilling || {},
    pocDetails: data.pocDetails || {},
    ownership: {
      ...(data.ownership || {}),
      businessDevelopmentOwner: data.ownership?.businessDevelopmentOwner || null,
      accountManager: data.ownership?.accountManager || null,
    },
    brandAssets: data.brandAssets || {},
  }
}

router.get('/', async (req, res) => {
  try {
    const list = await Company.find().sort({ name: 1 })
    res.json(list.map(serialize))
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not load brands' })
  }
})

router.post('/', uploadLogo, async (req, res) => {
  try {
    const payload = cleanPayload(parseData(req))
    const nameKey = keyOf(payload.name)

    if (await Company.exists({ nameKey })) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }

    const company = await Company.create({
      ...payload,
      nameKey,
      logo: req.file ? toDataUrl(req.file) : '',
    })

    res.status(201).json(serialize(company))
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }

    res.status(400).json({ message: err.message || 'Could not create brand' })
  }
})

router.patch('/:id', uploadLogo, async (req, res) => {
  try {
    const { id } = req.params
    if (!validId(id)) return res.status(400).json({ message: 'Invalid company id' })

    const company = await Company.findById(id)
    if (!company) return res.status(404).json({ message: 'Company not found' })

    const data = parseData(req)
    const payload = cleanPayload({
      ...serialize(company),
      ...data,
      name: data.name ?? company.name,
      email: data.email ?? company.email,
    })

    const nameKey = keyOf(payload.name)

    if (await Company.exists({ nameKey, _id: { $ne: company._id } })) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }

    company.name = payload.name
    company.nameKey = nameKey
    company.email = payload.email
    company.industry = payload.industry
    company.sector = payload.sector
    company.website = payload.website
    company.accountType = payload.accountType
    company.accounts = payload.accounts
    company.statutoryBilling = payload.statutoryBilling
    company.pocDetails = payload.pocDetails
    company.ownership = payload.ownership
    company.brandAssets = payload.brandAssets

    if (req.file) {
      company.logo = toDataUrl(req.file)
    } else if (req.body?.removeLogo === 'true' || data.removeLogo === true) {
      company.logo = ''
    }

    await company.save()
    res.json(serialize(company))
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }

    res.status(400).json({ message: err.message || 'Could not update brand' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    if (!validId(id)) return res.status(400).json({ message: 'Invalid company id' })

    const company = await Company.findByIdAndDelete(id)
    if (!company) return res.status(404).json({ message: 'Company not found' })

    res.json({ message: 'Company deleted' })
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not delete brand' })
  }
})

export default router



