import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import connectDB from './config/db.js'
import authRoutes from './routes/auth.js'
import taskRoutes from './routes/tasks.js'
import dashboardRoutes from './routes/dashboard.js'

const app = express()

app.use(express.json())
app.use(cookieParser())

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.get('/', (req, res) => {
  res.json({
    message: 'NEURO API is running',
    health: '/api/health',
    auth: '/api/auth',
    tasks: '/api/tasks',
    dashboard: '/api/dashboard'
  })
})
app.use('/api/auth', authRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/dashboard', dashboardRoutes)

app.use((req, res) => res.status(404).json({ message: 'Route not found' }))

app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({ message: err.message || 'Server error' })
})

const PORT = process.env.PORT || 5000

try {
  await connectDB()
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
} catch (err) {
  console.error('Failed to start:', err.message)
  process.exit(1)
}
