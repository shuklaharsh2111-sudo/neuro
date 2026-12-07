import { Router } from 'express'
import Task from '../models/Task.js'
import { protectOrDemo } from '../middleware/auth.js'

const router = Router()
router.use(protectOrDemo)

router.get('/', async (req, res) => {
  const tasks = await Task.find({ assignedTo: req.user._id }).sort({ dueDate: 1 })
  res.json(tasks)
})

router.post('/', async (req, res) => {
  const { title, status, dueDate } = req.body || {}
  if (!title) return res.status(400).json({ message: 'Title is required' })
  const task = await Task.create({ title, status, dueDate, assignedTo: req.user._id })
  res.status(201).json(task)
})

router.patch('/:id', async (req, res) => {
  const { title, status, dueDate } = req.body || {}
  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, assignedTo: req.user._id },
    { title, status, dueDate },
    { new: true, omitUndefined: true, runValidators: true }
  )
  if (!task) return res.status(404).json({ message: 'Task not found' })
  res.json(task)
})

router.delete('/:id', async (req, res) => {
  const task = await Task.findOneAndDelete({ _id: req.params.id, assignedTo: req.user._id })
  if (!task) return res.status(404).json({ message: 'Task not found' })
  res.json({ message: 'Task deleted' })
})

export default router
