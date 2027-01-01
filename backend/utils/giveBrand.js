import mongoose from 'mongoose'
import Company from '../models/Company.js'
import User from '../models/User.js'
import { MAX_CS_BRANDS, assignedBrandKeys, brandKey, isClientServicingDept } from './clientServicing.js'

const idOf = (v) => String(v?._id ?? v)

// Anyone put on a task gets its brand, so the brand shows in their Task Management.
// Only Client Servicing has a limit (MAX_CS_BRANDS); returns the names of those skipped because of it.
export async function giveBrandToAssignees(task) {
  const skipped = []
  const brand = await Company.findById(task.company).select('name')
  if (!brand) return skipped
  const ids = [task.assignedTo, ...(task.members || []),
    ...(task.deliverableMeta || []).flatMap((m) => [m?.owner, m?.intern])]
    .filter(Boolean).map(idOf).filter((id) => mongoose.isValidObjectId(id))
  const users = await User.find({ _id: { $in: ids }, role: { $nin: ['admin', 'superadmin'] } })
    .select('name employment.department responsibilities.assignedBrands')
  for (const user of users) {
    const keys = assignedBrandKeys(user)
    if (keys.includes(brandKey(brand.name))) continue
    if (isClientServicingDept(user.employment?.department) && keys.length >= MAX_CS_BRANDS) {
      skipped.push(user.name)
      continue
    }
    await User.updateOne({ _id: user._id }, { $addToSet: { 'responsibilities.assignedBrands': brand.name } })
  }
  return skipped
}
