
import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import connectDB from './config/db.js'
import authRoutes from './routes/auth.js'
import taskRoutes from './routes/tasks.js'
import dashboardRoutes from './routes/dashboard.js'
import path from 'path'
import { fileURLToPath } from 'url'

const app = express()
const PORT = process.env.PORT || 5000

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const frontendPath = path.resolve(__dirname, '../frontend/dist')

app.use(express.json())
app.use(cookieParser())

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

app.use('/api/auth', authRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/dashboard', dashboardRoutes)

app.use(express.static(frontendPath))

app.get('/{*path}', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ message: 'API route not found' })
  }

  res.sendFile(path.join(frontendPath, 'index.html'), err => {
    if (err) next(err)
  })
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({ message: err.message || 'Server error' })
})

try {
  await connectDB()
  app.listen(PORT, '0.0.0.0', () => console.log(`NEURO server running on port ${PORT}`))
} catch (err) {
  console.error('Failed to start:', err.message)
  process.exit(1)
}
