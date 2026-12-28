import 'dotenv/config'
import mongoose from 'mongoose'
import { writeFileSync } from 'node:fs'
import connectDB from './config/db.js'
import User from './models/User.js'
import Task from './models/Task.js'
import Company from './models/Company.js'
import { generateEmployeeId } from './utils/employees.js'

const daysFromNow = (d) => {
  const date = new Date()
  date.setDate(date.getDate() + d)
  return date
}

await connectDB()

// `node seed.js --clear-tasks` only removes every task (after saving a backup), then stops.
if (process.argv.includes('--clear-tasks')) {
  const backup = `tasks-backup-${Date.now()}.json`
  writeFileSync(backup, JSON.stringify(await Task.collection.find().toArray()))
  const { deletedCount } = await Task.deleteMany({})
  console.log(`Deleted ${deletedCount} tasks from ${mongoose.connection.name}. Backup: ${backup}`)
  await mongoose.disconnect()
  process.exit(0)
}

await Task.deleteMany({})
await User.deleteMany({ email: { $in: ['demo@neuro.com', 'manager@neuro.com', 'admin@neuro.com', 'hr@neuro.com', 'client@neuro.com'] } })

await User.create({
  name: 'Neuro Admin',
  email: 'admin@neuro.com',
  employeeId: await generateEmployeeId(),
  password: 'admin1234',
  role: 'admin',
})

await User.create({
  name: 'Neha Kapoor',
  email: 'hr@neuro.com',
  employeeId: await generateEmployeeId(),
  password: 'hr123456',
  role: 'hr',
  employment: { department: 'HR', designation: 'HR Manager' },
})

// Client Servicing: a regular employee whose department lets them create tasks (see canCreateTask in routes/tasks.js).
await User.create({
  name: 'Riya Desai',
  email: 'client@neuro.com',
  employeeId: await generateEmployeeId(),
  password: 'client123',
  employment: { department: 'Client Servicing', designation: 'Client Servicing Executive' },
})

const manager = await User.create({
  name: 'Priya Mehta',
  email: 'manager@neuro.com',
  employeeId: await generateEmployeeId(),
  password: 'manager123',
})

const demo = await User.create({
  name: 'Aarav Sharma',
  email: 'demo@neuro.com',
  employeeId: await generateEmployeeId(),
  password: 'demo1234',
  manager: manager._id,
})

// Sample brands (kept if they already exist, so real brands are never wiped).
const brandNames = ['Apex Health', 'Bluewave Labs', 'Cedar Systems', 'Delta Diagnostics', 'Evergreen Clinics']
const brands = []
for (const name of brandNames) {
  const nameKey = name.toLowerCase()
  const brand =
    (await Company.findOne({ nameKey })) || (await Company.create({ name, nameKey }))
  brands.push(brand)
}

// Assign the sample brands (max 5) to the Client Servicing user.
await User.updateOne({ email: 'client@neuro.com' }, { $set: { 'responsibilities.assignedBrands': brands.map((b) => b.name).slice(0, 5) } })

// [title, status, days from today, brand index]
const rows = [
  ['Review patient intake form', 'new', 2, 0],
  ['Update MRI report template', 'new', 4, 1],
  ['Schedule team sync', 'new', 1, 2],
  ['Send compliance documents', 'new', -2, 3],
  ['Validate scan upload pipeline', 'in_progress', 3, 3],
  ['Prepare weekly summary', 'in_progress', 1, 0],
  ['Fix OCR parsing issue', 'in_progress', -1, 4],
  ['Onboard new clinician', 'completed', -3, 1],
  ['Archive old case files', 'completed', -2, 2],
  ['Audit access permissions', 'completed', -5, 4],
  ['Sign off clinic SOP', 'approved', -4, 0],
  ['Approve vendor contract', 'approved', -1, 1],
]

const allApproved = { qc: 'approved', mgmt: 'approved', client: 'approved' }
const link = 'https://example.com/deliverable'

// Finished sample tasks carry a deliverable that matches their status, so the
// workflow (attachments -> Completed, all approvals -> Approved) agrees with them.
const withWork = (status) => {
  if (status === 'completed') {
    return { deliverables: ['Final deliverable'], submissions: [{ files: [], links: [link], reviews: {}, comments: {} }] }
  }
  if (status === 'approved') {
    return {
      deliverables: ['Final deliverable'],
      submissions: [{ files: [], links: [link], reviews: { [`l:${link}`]: allApproved }, comments: {} }],
    }
  }
  return {}
}

await Task.insertMany(
  rows.map(([title, status, days, brand]) => ({
    title,
    status,
    dueDate: daysFromNow(days),
    company: brands[brand]._id,
    assignedTo: demo._id,
    createdBy: demo._id,
    ...withWork(status),
  }))
)

console.log('Seeded. Demo login: demo@neuro.com / demo1234')
console.log('Admin login: admin@neuro.com / admin1234')
console.log('HR login:    hr@neuro.com / hr123456')
await mongoose.disconnect()
