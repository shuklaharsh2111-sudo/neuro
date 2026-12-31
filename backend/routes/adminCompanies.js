
import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import Company from '../models/Company.js'
import User from '../models/User.js'
import Task from '../models/Task.js'
import { scopeOf } from '../utils/scope.js'
import { snapshotUser, recordEdit } from '../utils/editHistory.js'
import { MAX_CS_BRANDS, isClientServicingDept, brandKey } from '../utils/clientServicing.js'

const router = Router()

const MAX_LOGO = 1024 * 1024
const MAX_PDF = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF,
    files: 20,
  },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'logo') {
      return IMAGE_TYPES.includes(file.mimetype)
        ? cb(null, true)
        : cb(new Error('Logo must be JPG, PNG or WEBP'))
    }

    if (file.fieldname.startsWith('agreement_')) {
      return file.mimetype === 'application/pdf'
        ? cb(null, true)
        : cb(new Error('Agreement must be a PDF file'))
    }

    cb(new Error('Unsupported file field'))
  },
})

const uploadFiles = (req, res, next) =>
  upload.any()(req, res, err => {
    if (!err) return next()

    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Uploaded file must be smaller than 5 MB'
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

  if (!name) throw new Error('Brand name is required')
  if (name.length > 60) throw new Error('Brand name is too long (max 60)')
  if (email && !EMAIL_RE.test(email)) {
    throw new Error('Enter a valid email address')
  }

  return {
    ...data,
    name,
    email,
    industry: String(data.industry || '').trim(),
    sector: String(data.sector || '').trim(),
    website: String(data.website || '').trim(),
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

const applyUploadedFiles = (payload, files) => {
  const accounts = [...payload.accounts]

  for (const file of files || []) {
    if (file.fieldname === 'logo') continue

    const match = file.fieldname.match(/^agreement_(\d+)$/)
    if (!match) continue

    const index = Number(match[1])
    if (!accounts[index]) continue

    accounts[index] = {
      ...accounts[index],
      agreement: {
        ...(accounts[index].agreement || {}),
        document: toDataUrl(file),
      },
    }
  }

  return { ...payload, accounts }
}

router.get('/', async (req, res) => {
  try {
    const list = await Company.find().sort({ name: 1 })
    res.json(list.map(serialize))
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not load brands' })
  }
})

router.post('/', uploadFiles, async (req, res) => {
  try {
    const data = applyUploadedFiles(cleanPayload(parseData(req)), req.files)
    const nameKey = keyOf(data.name)

    if (await Company.exists({ nameKey })) {
      return res.status(409).json({
        message: 'A company with this name already exists',
      })
    }

    const logoFile = req.files?.find(file => file.fieldname === 'logo')

    const company = await Company.create({
      ...data,
      nameKey,
      logo: logoFile ? toDataUrl(logoFile) : '',
    })

    res.status(201).json(serialize(company))
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'A company with this name already exists',
      })
    }

    res.status(400).json({ message: err.message || 'Could not create brand' })
  }
})

router.patch('/:id', uploadFiles, async (req, res) => {
  try {
    const { id } = req.params

    if (!validId(id)) {
      return res.status(400).json({ message: 'Invalid company id' })
    }

    const company = await Company.findById(id)

    if (!company) {
      return res.status(404).json({ message: 'Company not found' })
    }

    const data = parseData(req)

    const payload = cleanPayload({
      ...serialize(company),
      ...data,
      name: data.name ?? company.name,
      email: data.email ?? company.email,
    })

    const updatedPayload = applyUploadedFiles(payload, req.files)
    const nameKey = keyOf(updatedPayload.name)

    if (await Company.exists({ nameKey, _id: { $ne: company._id } })) {
      return res.status(409).json({
        message: 'A company with this name already exists',
      })
    }

    const oldName = company.name
    company.name = updatedPayload.name
    company.nameKey = nameKey
    company.email = updatedPayload.email
    company.industry = updatedPayload.industry
    company.sector = updatedPayload.sector
    company.website = updatedPayload.website
    company.accounts = updatedPayload.accounts
    company.statutoryBilling = updatedPayload.statutoryBilling
    company.pocDetails = updatedPayload.pocDetails
    company.ownership = updatedPayload.ownership
    company.brandAssets = updatedPayload.brandAssets

    const logoFile = req.files?.find(file => file.fieldname === 'logo')

    if (logoFile) {
      company.logo = toDataUrl(logoFile)
    } else if (req.body?.removeLogo === 'true' || data.removeLogo === true) {
      company.logo = ''
    }

    await company.save()
    // Assignments are stored by brand name, so a rename has to follow them.
    if (oldName !== company.name) {
      await User.updateMany(
        { 'responsibilities.assignedBrands': oldName },
        { $set: { 'responsibilities.assignedBrands.$': company.name } }
      )
    }
    // Open tasks that have no departments yet pick them up from the saved Scope of Work.
    for (const { service, platform, departments } of scopeOf(company)) {
      if (!departments.length) continue
      await Task.updateMany(
        {
          company: company._id,
          'taskType.service': service,
          'taskType.platform': platform,
          'departments.0': { $exists: false },
          qc: null,
          status: { $in: ['new', 'in_progress'] },
        },
        { $set: { departments: departments.map(name => ({ name })) } }
      )
    }
    res.json(serialize(company))
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'A company with this name already exists',
      })
    }

    res.status(400).json({ message: err.message || 'Could not update brand' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params

    if (!validId(id)) {
      return res.status(400).json({ message: 'Invalid company id' })
    }

    const company = await Company.findByIdAndDelete(id)

    if (!company) {
      return res.status(404).json({ message: 'Company not found' })
    }

    await User.updateMany({}, { $pull: { 'responsibilities.assignedBrands': company.name } })
    res.json({ message: 'Company deleted' })
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not delete brand' })
  }
})

// The only place brands are assigned: set exactly which people can see this brand.
router.put('/:id/members', async (req, res) => {
  try {
    const { userIds } = req.body || {}
    if (!validId(req.params.id) || !Array.isArray(userIds) || !userIds.every(validId)) {
      return res.status(400).json({ message: 'Invalid brand or people' })
    }
    const company = await Company.findById(req.params.id)
    if (!company) return res.status(404).json({ message: 'Company not found' })

    const key = brandKey(company.name)
    const wanted = new Set(userIds.map(String))
    const changes = []
    for (const user of await User.find({ role: { $ne: 'admin' } })) {
      const current = [...(user.responsibilities?.assignedBrands || [])]
      const has = current.some(n => brandKey(n) === key)
      const want = wanted.has(String(user._id))
      if (has === want) continue
      const next = want ? [...current, company.name] : current.filter(n => brandKey(n) !== key)
      if (want && isClientServicingDept(user.employment?.department) && new Set(next.map(brandKey)).size > MAX_CS_BRANDS) {
        return res.status(400).json({ message: `${user.name} already has ${MAX_CS_BRANDS} brands, the limit for Client Servicing` })
      }
      changes.push({ user, next })
    }

    // Everything is checked above, so nothing is half-saved when a limit is hit.
    for (const { user, next } of changes) {
      const before = snapshotUser(user)
      user.set('responsibilities.assignedBrands', next)
      await User.updateOne({ _id: user._id }, { $set: { 'responsibilities.assignedBrands': next } })
      await recordEdit({ before, user, actor: req.user })
    }
    res.json({ changed: changes.length })
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not assign the brand' })
  }
})

export default router
