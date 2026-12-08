import { Router } from 'express'
import Task from '../models/Task.js'
import User from '../models/User.js'
import { protectOrDemo } from '../middleware/auth.js'

const router = Router()

router.get('/', protectOrDemo, async (req, res) => {
  const userId = req.user._id
  const manager = req.user.manager ? await User.findById(req.user.manager) : null

  const base = { assignedTo: userId }
  const [newCount, inProgress, completed, overdue] = await Promise.all([
    Task.countDocuments({ ...base, status: 'new' }),
    Task.countDocuments({ ...base, status: 'in_progress' }),
    Task.countDocuments({ ...base, status: 'completed' }),
    Task.countDocuments({ ...base, status: { $ne: 'completed' }, dueDate: { $lt: new Date() } }),
  ])

  res.json({
    user: {
      name: req.user.name,
      avatar: req.user.avatar,
      role: req.user.role,
      manager: { name: manager?.name || 'Not assigned', role: 'Reporting Manager' },
    },
    stats: { new: newCount, inProgress, completed, overdue },
  })
})

export default router
