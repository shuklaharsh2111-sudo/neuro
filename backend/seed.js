// Clean reset: removes ALL users, tasks and companies (brands), plus the records that belong to users.
// Then creates sample companies, one admin, a manager for every department and 2 or 3 interns per manager.
// Also deletes the unused project files listed in UNUSED_FILES below.
// Holidays, weekly offs, role skills and candidates are kept.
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
import Company from './models/Company.js'
import { createUserWithEmployeeId } from './utils/employees.js'

const MODELS = [User, Task, Session, Leave, Announcement, EmployeeActionRequest, UserEditHistory, Company]

const DOMAIN = 'getunstoppable.co.in'
const ADMIN_PASSWORD = 'admin1234'
const TEAM_PASSWORD = 'neuro1234' // managers and interns
const COMPANIES = [
  { name: 'Acme Foods', industry: 'Food & Beverage' },
  { name: 'BlueWave Fitness', industry: 'Health & Fitness' },
  { name: 'UrbanNest Homes', industry: 'Real Estate' },
]
const DEPARTMENTS = [
  'Strategy', 'Creative', 'Social Media', 'Performance Marketing',
  'Content & Copywriting', 'Video Production', 'Client Servicing',
  'Business Development', 'Operations', 'HR', 'Finance', 'Technology',
]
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

for (const company of COMPANIES) {
  await Company.create({ ...company, nameKey: company.name.toLowerCase() })
}
console.log(`Added ${COMPANIES.length} companies`)

const addUser = async ({ email, type, department = '', designation = '', managerId = null, ...rest }) => {
  const user = await createUserWithEmployeeId({
    ...rest,
    email,
    systemAccess: { officialEmail: email }, // the login email
    employment: { type, department, designation, reportingManager: managerId },
    manager: managerId,
  })
  console.log(`Added ${user.employeeId}  ${email}`)
  return user
}

await addUser({
  name: 'Neuro Admin',
  email: `admin@${DOMAIN}`,
  password: ADMIN_PASSWORD,
  role: 'admin',
  type: 'Full-time',
})

const brands = COMPANIES.map(company => company.name)
let internNumber = 0
for (const [index, department] of DEPARTMENTS.entries()) {
  const slug = department.toLowerCase().replace(/[^a-z]+/g, '.')
  const manager = await addUser({
    name: `${department} Manager`,
    email: `${slug}.manager@${DOMAIN}`,
    password: TEAM_PASSWORD,
    role: department === 'HR' ? 'hr' : 'user',
    type: 'Full-time',
    department,
    designation: `${department} Manager`,
    responsibilities: { assignedBrands: brands },
  })

  // Teams alternate between 2 and 3 interns.
  for (let n = 1; n <= 2 + (index % 2); n++) {
    internNumber++
    await addUser({
      name: `${department} Intern ${n}`,
      email: `${slug}.intern${n}@${DOMAIN}`,
      password: TEAM_PASSWORD,
      type: 'Internship',
      department,
      designation: 'Intern',
      managerId: manager._id,
      responsibilities: { assignedBrands: brands },
    })
  }
}
console.log(`Added 1 admin, ${DEPARTMENTS.length} managers and ${internNumber} interns`)

console.log(`Database "${mongoose.connection.name}" is clean. Backup: backend/${folder}`)
console.log(`Admin login: admin@${DOMAIN} / ${ADMIN_PASSWORD}`)
console.log(`Managers and interns use the password ${TEAM_PASSWORD}`)
await mongoose.disconnect()