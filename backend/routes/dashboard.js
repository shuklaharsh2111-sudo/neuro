import { Router } from 'express'
import Task from '../models/Task.js'
import User from '../models/User.js'
import { protect } from '../middleware/auth.js'

const router = Router()

router.get('/', protect, async (req, res) => {
  const me = req.user
  const manager = me.manager ? await User.findById(me.manager) : null

  const mine = { $or: [{ assignedTo: me._id }, { createdBy: me._id }, { members: me._id }] }
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)

  const [newCount, inProgress, completed, approved, overdue] = await Promise.all([
    Task.countDocuments({ ...mine, status: 'new' }),
    Task.countDocuments({ ...mine, status: 'in_progress' }),
    Task.countDocuments({ ...mine, status: 'completed' }),
    Task.countDocuments({ ...mine, status: 'approved' }),
    Task.countDocuments({ ...mine, status: { $in: ['new', 'in_progress'] }, dueDate: { $lt: today } }),
  ])

  res.json({
    user: {
      id: String(me._id),
      name: me.name,
      avatar: me.avatar,
      role: me.role,
      designation: me.employment?.designation || '',
      department: me.employment?.department || '',
      manager: { name: manager?.name || 'Not assigned', role: 'Reporting Manager' },
    },
    stats: {
      new: newCount,
      inProgress,
      completed,
      approved,
      overdue,
      total: newCount + inProgress + completed + approved,
    },
  })
})

export default router
