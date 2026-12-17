import { Router } from 'express'
import Company from '../models/Company.js'
import { protect } from '../middleware/auth.js'
import { isBrandRestricted, assignedBrandKeys, brandKey } from '../utils/clientServicing.js'

const router = Router()

// Brand list for every signed-in user (task screens). Only public fields are returned;
// full brand details stay behind the admin routes.
router.get('/', protect, async (req, res) => {
  const list = await Company.find().sort({ name: 1 }).select('name logo')
  // Client Servicing staff only get the brands an admin assigned to them (max 5).
  const mine = isBrandRestricted(req.user) ? new Set(assignedBrandKeys(req.user)) : null
  res.json(list.filter((c) => !mine || mine.has(brandKey(c.name))).map((c) => ({ id: String(c._id), name: c.name, logo: c.logo || '' })))
})

export default router
