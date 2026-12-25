// Adds one manager account for each department that has none. It only adds users; nothing is deleted.
// Run from the backend folder:  node seedManagers.js <temporary-password>
import 'dotenv/config'
import mongoose from 'mongoose'
import connectDB from './config/db.js'
import User from './models/User.js'
import { generateEmployeeId } from './utils/employees.js'

const DEPARTMENTS = [
  'Strategy', 'Creative', 'Social Media', 'Performance Marketing',
  'Content & Copywriting', 'Video Production', 'Client Servicing',
  'Business Development', 'Operations', 'HR', 'Finance', 'Technology',
]

const password = process.argv[2]
if (!password || password.length < 8) {
  console.error('Give a temporary password of at least 8 characters: node seedManagers.js <password>')
  process.exit(1)
}

await connectDB()

for (const department of DEPARTMENTS) {
  const designation = `${department} Manager`
  const slug = department.toLowerCase().replace(/[^a-z]+/g, '.')
  const email = `${slug}.manager@neuro.com`
  const exists = await User.exists({ $or: [{ email }, { 'employment.designation': designation }] })
  if (exists) {
    console.log(`Skipped ${designation} (already there)`)
    continue
  }
  await User.create({
    name: designation,
    email,
    password,
    employeeId: await generateEmployeeId(),
    employment: { department, designation },
  })
  console.log(`Added ${designation}: ${email}`)
}

await mongoose.disconnect()
