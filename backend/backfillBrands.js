// Run once: gives the people on existing tasks the task's brand.  node backfillBrands.js
import 'dotenv/config'
import mongoose from 'mongoose'
import connectDB from './config/db.js'
import Task from './models/Task.js'
import { giveBrandToAssignees } from './utils/giveBrand.js'

await connectDB()
const skipped = new Set()
let count = 0
for await (const task of Task.find({ company: { $ne: null } }).select('company assignedTo members deliverableMeta')) {
  for (const name of await giveBrandToAssignees(task)) skipped.add(name)
  count += 1
}
console.log(`Checked ${count} tasks.`)
if (skipped.size) console.log(`At the Client Servicing brand limit, not changed: ${[...skipped].join(', ')}`)
await mongoose.disconnect()
