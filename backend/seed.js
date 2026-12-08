import 'dotenv/config'
import mongoose from 'mongoose'
import connectDB from './config/db.js'
import User from './models/User.js'
import Task from './models/Task.js'

const daysFromNow = (d) => {
  const date = new Date()
  date.setDate(date.getDate() + d)
  return date
}

await connectDB()

await Task.deleteMany({})
await User.deleteMany({ email: { $in: ['demo@neuro.com', 'manager@neuro.com', 'admin@neuro.com', 'hr@neuro.com'] } })

await User.create({
  name: 'Neuro Admin',
  email: 'admin@neuro.com',
  password: 'admin1234',
  role: 'admin',
})

await User.create({
  name: 'Neha Kapoor',
  email: 'hr@neuro.com',
  password: 'hr123456',
  role: 'hr',
  employment: { department: 'HR', designation: 'HR Manager' },
})

const manager = await User.create({
  name: 'Priya Mehta',
  email: 'manager@neuro.com',
  password: 'manager123',
})

const demo = await User.create({
  name: 'Aarav Sharma',
  email: 'demo@neuro.com',
  password: 'demo1234',
  manager: manager._id,
})

const rows = [
  ['Review patient intake form', 'new', 2],
  ['Update MRI report template', 'new', 4],
  ['Schedule team sync', 'new', 1],
  ['Send compliance documents', 'new', -2],
  ['Validate scan upload pipeline', 'in_progress', 3],
  ['Prepare weekly summary', 'in_progress', 1],
  ['Fix OCR parsing issue', 'in_progress', -1],
  ['Onboard new clinician', 'completed', -3],
  ['Archive old case files', 'completed', -2],
  ['Audit access permissions', 'completed', -5],
]

await Task.insertMany(
  rows.map(([title, status, days]) => ({
    title,
    status,
    dueDate: daysFromNow(days),
    assignedTo: demo._id,
  }))
)

console.log('Seeded. Demo login: demo@neuro.com / demo1234')
console.log('Admin login: admin@neuro.com / admin1234')
console.log('HR login:    hr@neuro.com / hr123456')
console.log('Admin login: admin@neuro.com / admin1234  (change this password!)')
await mongoose.disconnect()
