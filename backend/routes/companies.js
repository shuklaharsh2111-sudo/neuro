import { Router } from 'express'
import { isValidObjectId } from 'mongoose'
import Company from '../models/Company.js'
import Playbook from '../models/Playbook.js'
import { scopeOf } from '../utils/scope.js'
import { protect } from '../middleware/auth.js'
import { isBrandRestricted, assignedBrandKeys, brandKey, isClientServicingDept } from '../utils/clientServicing.js'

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

// ---------------- Playbook: the brand's Do's and Don'ts ----------------
const LISTS = ['dos', 'donts']

// The department tag and count of a point. Only the ones sent are returned.
function pointExtras(body = {}) {
  const extras = {}
  if ('department' in body) extras.department = String(body.department ?? '').trim().slice(0, 60)
  if ('count' in body) extras.count = Math.min(999, Math.max(0, Math.trunc(Number(body.count)) || 0))
  return extras
}

// The brand, if this user is allowed to see it.
async function visibleBrand(req) {
  const brand = isValidObjectId(req.params.id) ? await Company.findById(req.params.id).select('name') : null
  const hidden = brand && isBrandRestricted(req.user) && !assignedBrandKeys(req.user).includes(brandKey(brand.name))
  return hidden ? null : brand
}

// A point can be removed by whoever added it, Client Servicing and admins.
const canRemoveAny = (user) =>
  ['admin', 'superadmin'].includes(user.role) || isClientServicingDept(user.employment?.department)

async function sendPlaybook(req, res) {
  const book = await Playbook.findOne({ company: req.params.id }).lean()
  const view = (list = []) => list.map((p) => ({
    id: String(p._id),
    text: p.text,
    department: p.department || '',
    count: p.count || 0,
    canRemove: canRemoveAny(req.user) || String(p.createdBy) === String(req.user._id),
  }))
  res.json({ dos: view(book?.dos), donts: view(book?.donts) })
}

router.get('/:id/playbook', protect, async (req, res) => {
  if (!(await visibleBrand(req))) return res.status(404).json({ message: 'Brand not found' })
  await sendPlaybook(req, res)
})

router.post('/:id/playbook', protect, async (req, res) => {
  if (!(await visibleBrand(req))) return res.status(404).json({ message: 'Brand not found' })
  const { list } = req.body || {}
  const text = String(req.body?.text ?? '').trim().slice(0, 500)
  if (!LISTS.includes(list) || !text) return res.status(400).json({ message: 'Write the point first' })
  await Playbook.updateOne(
    { company: req.params.id },
    { $push: { [list]: { text, ...pointExtras(req.body), createdBy: req.user._id } } },
    { upsert: true },
  )
  await sendPlaybook(req, res)
})

// Change a point's department tag or count. Same rights as removing it.
router.patch('/:id/playbook/:list/:pointId', protect, async (req, res) => {
  const { list, pointId } = req.params
  if (!(await visibleBrand(req)) || !LISTS.includes(list) || !isValidObjectId(pointId)) {
    return res.status(404).json({ message: 'Point not found' })
  }
  const extras = Object.entries(pointExtras(req.body))
  if (extras.length) {
    const match = { _id: pointId, ...(canRemoveAny(req.user) ? {} : { createdBy: req.user._id }) }
    await Playbook.updateOne(
      { company: req.params.id, [list]: { $elemMatch: match } },
      { $set: Object.fromEntries(extras.map(([key, value]) => [`${list}.$.${key}`, value])) },
    )
  }
  await sendPlaybook(req, res)
})

router.delete('/:id/playbook/:list/:pointId', protect, async (req, res) => {
  const { list, pointId } = req.params
  if (!(await visibleBrand(req)) || !LISTS.includes(list) || !isValidObjectId(pointId)) {
    return res.status(404).json({ message: 'Point not found' })
  }
  const match = { _id: pointId, ...(canRemoveAny(req.user) ? {} : { createdBy: req.user._id }) }
  await Playbook.updateOne({ company: req.params.id }, { $pull: { [list]: match } })
  await sendPlaybook(req, res)
})

export default router
