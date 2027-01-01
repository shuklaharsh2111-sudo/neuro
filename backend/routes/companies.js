import { Router } from 'express'
import { isValidObjectId } from 'mongoose'
import Company from '../models/Company.js'
import { scopeOf } from '../utils/scope.js'
import { protect } from '../middleware/auth.js'
import { isBrandRestricted, assignedBrandKeys, brandKey } from '../utils/clientServicing.js'

const router = Router()

// Brand list for every signed-in user (task screens). Only public fields are returned;
// full brand details stay behind the admin routes.
router.get('/', protect, async (req, res) => {
  try {
    const list = await Company.find()
      .sort({ name: 1 })
      .select('name logo industry sector ownership.status')

    const mine = isBrandRestricted(req.user)
      ? new Set(assignedBrandKeys(req.user))
      : null

    const filtered = list.filter(
      company => !mine || mine.has(brandKey(company.name))
    )

    res.json(
      filtered.map(company => ({
        id: String(company._id),
        _id: String(company._id),
        name: company.name,
        logo: company.logo || '',
        industry: company.industry || '',
        sector: company.sector || '',
        ownership: {
          status: company.ownership?.status || '',
        },
      }))
    )
  } catch (error) {
    console.error('Companies fetch error:', error)
    res.status(500).json({ message: 'Unable to fetch companies' })
  }
})

// The brand's Scope of Work, used as Task Types. Commercial details are never returned.
router.get('/:id/scope', protect, async (req, res) => {
  const brand = isValidObjectId(req.params.id) ? await Company.findById(req.params.id).select('name accounts') : null
  const hidden = brand && isBrandRestricted(req.user) && !assignedBrandKeys(req.user).includes(brandKey(brand.name))
  if (!brand || hidden) return res.status(404).json({ message: 'Brand not found' })
  res.json(scopeOf(brand))
})

export default router
