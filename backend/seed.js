// Clean reset: removes ALL users and tasks, plus the records that belong to users. Then creates one admin.
// Also deletes the unused project files listed in UNUSED_FILES below.
// Brands, holidays, weekly offs, role skills and candidates are kept.
// Run from the backend folder:  npm run seed
import 'dotenv/config'
import mongoose from 'mongoose'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import connectDB from './config/db.js'
import User from './models/User.js'
import Task from './models/Task.js'
import Session from './models/Session.js'
import Leave from './models/Leave.js'
import Announcement from './models/Announcement.js'
import EmployeeActionRequest from './models/EmployeeActionRequest.js'
import UserEditHistory from './models/UserEditHistory.js'
import { generateEmployeeId } from './utils/employees.js'

const MODELS = [User, Task, Session, Leave, Announcement, EmployeeActionRequest, UserEditHistory]
// Paths are from the project root. Only these exact files are deleted.
const UNUSED_FILES = [
  'cleanup.ps1',
  'frontend/src/components/PresentToday.jsx',
  'frontend/src/components/QcBox.jsx',
  'frontend/src/components/TeamTaskView.jsx',
  'frontend/src/components/AdminTopbar.jsx',
  'frontend/src/components/DueCalendar.jsx',
  'frontend/src/components/admin/users/DeleteUserModal.jsx',
  'frontend/src/components/admin/users/AssignBrandsModal.jsx',
  'frontend/src/components/admin/users/UsersFilters.jsx',
  'frontend/src/components/admin/users/EmployeeActionRequests.jsx',
  'frontend/src/components/hr/HrPageHeader.jsx',
  'frontend/src/components/hr/hrHelpers.js',
  'frontend/src/components/hr/HrDirectory.jsx',
  'frontend/src/styles/admintopbar.css',
  'frontend/src/styles/superadmin.css',
  'frontend/src/styles/hremp_perf.css',
  'frontend/src/pages/AdminOnline.jsx',
  'DELETE.txt',
]

const { EJSON } = mongoose.mongo.BSON

await connectDB()

// Back up everything before deleting anything, so a failed backup stops the run.
const folder = `backups/${Date.now()}`
mkdirSync(folder, { recursive: true })
for (const Model of MODELS) {
  const docs = await Model.collection.find().toArray()
  writeFileSync(`${folder}/${Model.collection.name}.json`, EJSON.stringify(docs, { relaxed: false }))
}

for (const Model of MODELS) {
  const { deletedCount } = await Model.deleteMany({})
  console.log(`Deleted ${deletedCount} from ${Model.collection.name}`)
}

// force: a file that is already gone is skipped without an error.
for (const file of UNUSED_FILES) {
  rmSync(new URL(`../${file}`, import.meta.url), { force: true })
}
console.log('Unused files removed')

await User.create({
  name: 'Neuro Admin',
  email: 'admin@neuro.com',
  employeeId: await generateEmployeeId(),
  password: 'admin1234',
  role: 'admin',
})

console.log(`Database "${mongoose.connection.name}" is clean. Backup: backend/${folder}`)
console.log('Admin login: admin@neuro.com / admin1234')
await mongoose.disconnect()
