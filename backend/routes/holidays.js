import { Router } from 'express'
import Holiday from '../models/Holiday.js'
import { protectAllowSuper } from '../middleware/auth.js'
import { isRealDate } from '../utils/attendanceTime.js'
import { validId } from '../utils/employees.js'
import { cleanRules, getWeeklyOff, loadWeeklyOff, saveWeeklyOff } from '../utils/weeklyOff.js'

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

// Weekly off (e.g. Sundays and the 2nd / 4th Saturday). Defined before the /:id routes below.
router.get('/weekly-off', async (req, res, next) => {
  try {
    await loadWeeklyOff()
    res.json({ rules: getWeeklyOff() })
  } catch (err) {
    next(err)
  }
})

router.put('/weekly-off', canEdit, async (req, res, next) => {
  try {
    const { rules, error } = cleanRules(req.body?.rules)
    if (error) return res.status(400).json({ message: error })
    res.json({ rules: await saveWeeklyOff(rules, req.user?.name || '') })
  } catch (err) {
    next(err)
  }
})

const MAX_RANGE_DAYS = 31

// Every calendar day from `start` to `end` (both YYYY-MM-DD), inclusive.
function datesBetween(start, end) {
  const out = []
  const d = new Date(`${start}T12:00:00Z`)
  const last = new Date(`${end}T12:00:00Z`)
  while (d <= last && out.length <= MAX_RANGE_DAYS) {
    out.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

// Add one holiday, or a run of days (e.g. a 3-day festival) when `endDate` is sent.
router.post('/', canEdit, async (req, res, next) => {
  try {
    const date = String(req.body?.date || '')
    const endDate = String(req.body?.endDate || '')
    const name = String(req.body?.name || '').trim()
    if (!isRealDate(date)) return res.status(400).json({ message: 'Pick a valid date' })
    if (!name) return res.status(400).json({ message: 'Enter the holiday name' })
    if (name.length > 80) return res.status(400).json({ message: 'Holiday name can be at most 80 characters' })

    if (endDate && endDate !== date) {
      if (!isRealDate(endDate)) return res.status(400).json({ message: 'Pick a valid end date' })
      if (endDate < date) return res.status(400).json({ message: 'End date cannot be before the start date' })
      const days = datesBetween(date, endDate)
      if (days.length > MAX_RANGE_DAYS) {
        return res.status(400).json({ message: `A range can cover at most ${MAX_RANGE_DAYS} days` })
      }
      const taken = new Set((await Holiday.find({ date: { $in: days } }).select('date').lean()).map((h) => h.date))
      const fresh = days.filter((d) => !taken.has(d))
      if (fresh.length === 0) return res.status(409).json({ message: 'Every day in that range already has a holiday' })
      const created = await Holiday.insertMany(
        fresh.map((d) => ({ date: d, name, addedBy: req.user?.name || '' }))
      )
      return res.status(201).json({
        added: created.length,
        skipped: days.length - created.length,
        holidays: created.map((h) => ({ id: String(h._id), date: h.date, name: h.name })),
      })
    }

    if (await Holiday.exists({ date })) return res.status(409).json({ message: 'That day already has a holiday' })

    const h = await Holiday.create({ date, name, addedBy: req.user?.name || '' })
    res.status(201).json({ id: String(h._id), date: h.date, name: h.name })
  } catch (err) {
    next(err)
  }
})

// Change a holiday's name and/or date.
router.put('/:id', canEdit, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid holiday id' })
    const date = String(req.body?.date || '')
    const name = String(req.body?.name || '').trim()
    if (!isRealDate(date)) return res.status(400).json({ message: 'Pick a valid date' })
    if (!name) return res.status(400).json({ message: 'Enter the holiday name' })
    if (name.length > 80) return res.status(400).json({ message: 'Holiday name can be at most 80 characters' })
    if (await Holiday.exists({ date, _id: { $ne: req.params.id } })) {
      return res.status(409).json({ message: 'That day already has a holiday' })
    }

    const h = await Holiday.findByIdAndUpdate(req.params.id, { date, name }, { new: true })
    if (!h) return res.status(404).json({ message: 'Holiday not found' })
    res.json({ id: String(h._id), date: h.date, name: h.name })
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
