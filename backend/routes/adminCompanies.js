
import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import Company from '../models/Company.js'

const router = Router()

const MAX_LOGO = 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const INDUSTRIES = [
  'Real Estate',
  'FMCG',
  'BFSI',
  'Healthcare',
  'Hospitality',
  'Lifestyle',
  'E-commerce',
  'Education',
  'Fitness & Wellness',
  'Other',
]
const ACCOUNT_TYPES = ['Retainer', 'Project']
const ACCOUNT_STATUSES = ['Onboarding', 'Active', 'Completed', 'On Hold']

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO, files: 1 },
  fileFilter: (req, file, cb) =>
    IMAGE_TYPES.includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Logo must be a JPG, PNG or WEBP image')),
})

const uploadLogo = (req, res, next) =>
  upload.single('logo')(req, res, (err) => {
    if (!err) return next()
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Logo must be smaller than 1 MB'
        : err.message
    res.status(400).json({ message })
  })

const toDataUrl = (file) =>
  `data:${file.mimetype};base64,${file.buffer.toString('base64')}`

const keyOf = (name) => name.trim().toLowerCase().replace(/\s+/g, ' ')
const validId = (id) => mongoose.isValidObjectId(id)

const parseData = (body = {}) => {
  if (body.data) {
    try {
      return typeof body.data === 'string'
        ? JSON.parse(body.data)
        : body.data
    } catch {
      throw new Error('Invalid company data JSON')
    }
  }
  return body
}

const serialize = (company) => ({
  id: company._id,
  name: company.name,
  email: company.email || '',
  logo: company.logo || '',
  brandInformation: company.brandInformation || {},
  accounts: company.accounts || [],
  statutoryBilling: company.statutoryBilling || {},
  pocDetails: company.pocDetails || {},
  ownership: company.ownership || {},
  brandAssets: company.brandAssets || {},
  createdAt: company.createdAt,
  updatedAt: company.updatedAt,
})

const validateCompany = (data) => {
  const name = String(data.name || data.brandInformation?.brandName || '').trim()
  const email = String(data.email || '').trim().toLowerCase()

  if (!name) throw new Error('Brand name is required')
  if (name.length > 60) throw new Error('Brand name must be within 60 characters')
  if (email && !EMAIL_RE.test(email)) throw new Error('Enter a valid email address')

  if (data.brandInformation?.industry &&
      !INDUSTRIES.includes(data.brandInformation.industry)) {
    throw new Error('Invalid industry selected')
  }

  if (data.accounts !== undefined && !Array.isArray(data.accounts)) {
    throw new Error('Accounts must be an array')
  }

  for (const account of data.accounts || []) {
    if (!ACCOUNT_TYPES.includes(account.accountType)) {
      throw new Error('Select a valid account type')
    }

    if (account.status && !ACCOUNT_STATUSES.includes(account.status)) {
      throw new Error('Invalid account status')
    }

    const startDate = account.agreement?.startDate
    const endDate = account.agreement?.endDate

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      throw new Error('Agreement end date cannot be before start date')
    }
  }

  return { name, email }
}

const applyData = (company, data) => {
  const { name, email } = validateCompany(data)

  company.name = name
  company.nameKey = keyOf(name)
  company.email = email

  if (data.brandInformation !== undefined) {
    company.brandInformation = {
      brandName: name,
      industry: '',
      sector: '',
      website: '',
      ...data.brandInformation,
    }
  } else {
    company.brandInformation.brandName = name
  }

  if (data.accounts !== undefined) company.accounts = data.accounts
  if (data.statutoryBilling !== undefined) {
    company.statutoryBilling = data.statutoryBilling
  }
  if (data.pocDetails !== undefined) company.pocDetails = data.pocDetails
  if (data.ownership !== undefined) company.ownership = data.ownership
  if (data.brandAssets !== undefined) company.brandAssets = data.brandAssets

  return company
}

router.get('/', async (req, res) => {
  try {
    const list = await Company.find().sort({ name: 1 })
    res.json(list.map(serialize))
  } catch (err) {
    res.status(500).json({ message: 'Failed to load companies' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid company id' })
    }

    const company = await Company.findById(req.params.id)
    if (!company) return res.status(404).json({ message: 'Company not found' })

    res.json(serialize(company))
  } catch (err) {
    res.status(500).json({ message: 'Failed to load company' })
  }
})

router.post('/', uploadLogo, async (req, res) => {
  try {
    const data = parseData(req.body)
    const { name } = validateCompany(data)
    const nameKey = keyOf(name)

    if (await Company.exists({ nameKey })) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }

    const company = new Company({
      name,
      nameKey,
      email: data.email || '',
      brandInformation: {
        brandName: name,
        industry: '',
        sector: '',
        website: '',
        ...(data.brandInformation || {}),
      },
      accounts: data.accounts || [],
      statutoryBilling: data.statutoryBilling || {},
      pocDetails: data.pocDetails || {},
      ownership: data.ownership || {},
      brandAssets: data.brandAssets || {},
      logo: req.file ? toDataUrl(req.file) : data.logo || '',
    })

    await company.save()
    res.status(201).json(serialize(company))
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }
    res.status(400).json({ message: err.message || 'Failed to create company' })
  }
})

router.patch('/:id', uploadLogo, async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid company id' })
    }

    const company = await Company.findById(req.params.id)
    if (!company) return res.status(404).json({ message: 'Company not found' })

    const data = parseData(req.body)

    if (data.name !== undefined || data.brandInformation?.brandName !== undefined) {
      const newName = String(
        data.name || data.brandInformation?.brandName || company.name
      ).trim()

      const newKey = keyOf(newName)

      if (await Company.exists({
        nameKey: newKey,
        _id: { $ne: company._id },
      })) {
        return res.status(409).json({ message: 'A company with this name already exists' })
      }
    }

    applyData(company, {
      ...data,
      name: data.name || data.brandInformation?.brandName || company.name,
      email: data.email !== undefined ? data.email : company.email,
    })

    if (req.file) company.logo = toDataUrl(req.file)
    else if (req.body.removeLogo === 'true') company.logo = ''
    else if (data.logo !== undefined) company.logo = data.logo

    await company.save()
    res.json(serialize(company))
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'A company with this name already exists' })
    }
    res.status(400).json({ message: err.message || 'Failed to update company' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid company id' })
    }

    const company = await Company.findByIdAndDelete(req.params.id)
    if (!company) return res.status(404).json({ message: 'Company not found' })

    res.json({ message: 'Company deleted' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete company' })
  }
})

export default router
