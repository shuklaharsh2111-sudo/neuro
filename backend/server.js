
import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import path from 'path'
import { fileURLToPath } from 'url'
import connectDB from './config/db.js'
import authRoutes from './routes/auth.js'
import taskRoutes from './routes/tasks.js'
import dashboardRoutes from './routes/dashboard.js'
import companyRoutes from './routes/companies.js'
import meetingRoutes from './routes/meetings.js'
import adminRoutes from './routes/admin.js'
import hrRoutes from './routes/hr.js'
import announcementRoutes from './routes/announcements.js'
import superAdminRoutes from './routes/superAdmin.js'
import { superAdminConfig, warnIfWeak } from './utils/superAdmin.js'
import myAttendanceRoutes from './routes/myAttendance.js'
import { startPurgeJob } from './utils/purgeDeleted.js'
import holidayRoutes from './routes/holidays.js'
import { seedHolidays } from './utils/seedHolidays.js'
import { loadWeeklyOff } from './utils/weeklyOff.js'
import musicRoutes from './routes/music.js'

const app = express()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const frontendPath = path.resolve(__dirname, '../frontend/dist')

app.use(express.json())
app.use(cookieParser())

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', authRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/companies', companyRoutes)
app.use('/api/meetings', meetingRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/hr', hrRoutes)
app.use('/api/announcements', announcementRoutes)
app.use('/api/superadmin', superAdminRoutes)
app.use('/api/my-attendance', myAttendanceRoutes)
app.use('/api/holidays', holidayRoutes)
app.use('/api/music', musicRoutes)

app.use(express.static(frontendPath))

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API route not found' })
})

app.use((req, res, next) => {
  res.sendFile(path.join(frontendPath, 'index.html'), err => {
    if (err) next(err)
  })
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({
    message: err.message || 'Server error'
  })
})

const PORT = process.env.PORT || 5000

try {
  await connectDB()
  startPurgeJob()
  await seedHolidays()
  await loadWeeklyOff()
  if (superAdminConfig()) warnIfWeak()
  else console.log('Super admin is off: set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in .env to turn it on.')
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
    console.log(`Frontend served from: ${frontendPath}`)
  })
} catch (err) {
  console.error('Failed to start:', err.message)
  process.exit(1)
}
