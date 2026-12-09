import { Router } from 'express'
import Company from '../models/Company.js'
import { protect } from '../middleware/auth.js'

const router = Router()

// Brand list for every signed-in user (task screens). Only public fields are returned;
// full brand details stay behind the admin routes.
router.get('/', protect, async (req, res) => {
  const list = await Company.find().sort({ name: 1 }).select('name logo')
  res.json(list.map((c) => ({ id: String(c._id), name: c.name, logo: c.logo || '' })))
})

export default router
