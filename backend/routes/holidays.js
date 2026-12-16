import { Router } from 'express'
import Holiday from '../models/Holiday.js'
import { protectAllowSuper } from '../middleware/auth.js'
import { isRealDate } from '../utils/attendanceTime.js'
import { validId } from '../utils/employees.js'

const router = Router()
router.use(protectAllowSuper)

// Everyone who is signed in (employees, HR, admins, super admin) can see the holidays.
router.get('/', async (req, res, next) => {
  try {
    const holidays = await Holiday.find().sort({ date: 1 }).lean()
    res.json(holidays.map((h) => ({ id: String(h._id), date: h.date, name: h.name })))
  } catch (err) {
    next(err)
  }
})

// Only admin, HR and the super admin can change the list.
const canEdit = (req, res, next) => {
  if (!['admin', 'hr', 'superadmin'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Only admin or HR can change holidays' })
  }
  next()
}

router.post('/', canEdit, async (req, res, next) => {
  try {
    const date = String(req.body?.date || '')
    const name = String(req.body?.name || '').trim()
    if (!isRealDate(date)) return res.status(400).json({ message: 'Pick a valid date' })
    if (!name) return res.status(400).json({ message: 'Enter the holiday name' })
    if (name.length > 80) return res.status(400).json({ message: 'Holiday name can be at most 80 characters' })
    if (await Holiday.exists({ date })) return res.status(409).json({ message: 'That day already has a holiday' })

    const h = await Holiday.create({ date, name, addedBy: req.user?.name || '' })
    res.status(201).json({ id: String(h._id), date: h.date, name: h.name })
  } catch (err) {
    next(err)
  }
})

router.delete('/:id', canEdit, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid holiday id' })
    const removed = await Holiday.findByIdAndDelete(req.params.id)
    if (!removed) return res.status(404).json({ message: 'Holiday not found' })
    res.json({ message: 'Holiday removed' })
  } catch (err) {
    next(err)
  }
})

export default router
