
import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Megaphone, ListChecks, Activity, Droplets, Building2, RefreshCw, Clock3, CheckCircle2, Circle, ArrowUpRight, Paperclip, Plus, Minus } from 'lucide-react'
import AnnouncementModal from './AnnouncementModal'
import '../styles/commondashboard.css'

const WATER_GOAL = 8
const WATER_KEY = 'neuro.waterReminder'

const getGreeting = () => {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

const getUserName = (user) => user?.name?.trim()?.split(' ')[0] || 'there'
const getTaskTitle = (task) => task?.title || 'Untitled task'
const getDisplayValue = (value, fallback = '') => {
  if (value == null || value === '') return fallback
  if (typeof value === 'string' || typeof value === 'number') return value
  if (Array.isArray(value)) return value.map(item => getDisplayValue(item)).filter(Boolean).join(', ')
  if (typeof value === 'object') {
    return [value.service, value.platform]
      .filter(Boolean)
      .map(item => getDisplayValue(item))
      .join(' · ') || fallback
  }
  return fallback
}
const getTaskStatus = (task) => String(task?.status || '').toLowerCase()
const getId = (value) => typeof value === 'object' && value !== null ? String(value._id || value.id || '') : String(value || '')

const formatDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

const readWater = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(WATER_KEY) || '{}')
    return saved.date === new Date().toDateString() ? Math.max(0, Number(saved.count) || 0) : 0
  } catch {
    return 0
  }
}

const getList = (data, keys = []) => {
  if (Array.isArray(data)) return data
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key]
  }
  return []
}

export default function CommonDashboard({ me }) {
  const [announcements, setAnnouncements] = useState([])
  const [tasks, setTasks] = useState([])
  const [brands, setBrands] = useState([])
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null)
  const [waterCount, setWaterCount] = useState(readWater)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadErrors, setLoadErrors] = useState([])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    setLoadErrors([])

    const results = await Promise.allSettled([
      axios.get('/api/announcements/feed', { withCredentials: true }),
      axios.get('/api/tasks', { withCredentials: true }),
      axios.get('/api/companies', { withCredentials: true })
    ])

    const [announcementResult, taskResult, brandResult] = results
    const failed = []

    if (announcementResult.status === 'fulfilled') {
      setAnnouncements(getList(announcementResult.value.data, ['announcements']))
    } else {
      setAnnouncements([])
      failed.push('Announcements')
    }

    if (taskResult.status === 'fulfilled') {
      setTasks(getList(taskResult.value.data, ['tasks']))
    } else {
      setTasks([])
      failed.push('Tasks')
    }

    if (brandResult.status === 'fulfilled') {
      setBrands(getList(brandResult.value.data, ['companies', 'brands']))
    } else {
      setBrands([])
      failed.push('Brands')
    }

    setLoadErrors(failed)
    if (failed.length === 3) setError('Dashboard information could not be loaded. Please try again.')
    setLoading(false)
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    const today = new Date().toDateString()
    try {
      const saved = JSON.parse(localStorage.getItem(WATER_KEY) || '{}')
      if (saved.date !== today) {
        localStorage.setItem(WATER_KEY, JSON.stringify({ date: today, count: 0 }))
        setWaterCount(0)
      }
    } catch {
      localStorage.setItem(WATER_KEY, JSON.stringify({ date: today, count: 0 }))
      setWaterCount(0)
    }
  }, [])

  const updateWater = (change) => {
    const next = Math.max(0, Math.min(30, waterCount + change))
    setWaterCount(next)
    localStorage.setItem(WATER_KEY, JSON.stringify({ date: new Date().toDateString(), count: next }))
  }

  const myTasks = useMemo(() => {
    const userId = getId(me?._id || me?.id)
    if (!userId) return []

    return tasks.filter((task) => {
      const assignedTo = getId(task.assignedTo)
      const members = Array.isArray(task.members) ? task.members : []
      return assignedTo === userId || members.some((member) => getId(member) === userId)
    })
  }, [tasks, me])

  const completedTasks = myTasks.filter((task) => ['completed', 'done', 'closed'].includes(getTaskStatus(task)))
  const pendingTasks = myTasks.filter((task) => !['completed', 'done', 'closed'].includes(getTaskStatus(task)))
  const unreadCount = announcements.filter((item) => !item.isRead).length
  const waterProgress = Math.min(100, (waterCount / WATER_GOAL) * 100)
  const taskProgress = myTasks.length ? Math.round((completedTasks.length / myTasks.length) * 100) : 0

  const handleOpenAnnouncement = async (announcement) => {
    const announcementId = announcement.id || announcement._id
    setSelectedAnnouncement(announcement)

    if (!announcement.isRead && announcementId) {
      setAnnouncements((current) => current.map((item) => {
        const itemId = item.id || item._id
        return String(itemId) === String(announcementId) ? { ...item, isRead: true } : item
      }))

      try {
        await axios.post(`/api/announcements/${announcementId}/read`, {}, { withCredentials: true })
      } catch {
        setAnnouncements((current) => current.map((item) => {
          const itemId = item.id || item._id
          return String(itemId) === String(announcementId) ? { ...item, isRead: false } : item
        }))
      }
    }
  }

  return (
    <main className="common-dashboard">
      <header className="cd-header">
        <div>
          <span className="cd-eyebrow">YOUR WORKSPACE</span>
          <h1>{getGreeting()}, {getUserName(me)} 👋</h1>
          <p>Here's what's happening in your workspace today.</p>
        </div>
        <button type="button" className="cd-refresh" onClick={loadDashboard} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'cd-spin' : ''} />
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {error && <div className="cd-error">{error}</div>}
      {loadErrors.length > 0 && loadErrors.length < 3 && <div className="cd-error">Unable to load: {loadErrors.join(', ')}. Other dashboard sections are available.</div>}

      <section className="cd-grid">
        <article className="cd-card cd-announcements">
          <div className="cd-card-heading">
            <div className="cd-heading-icon purple"><Megaphone size={19} /></div>
            <div>
              <h2>Announcements</h2>
              <p>Latest company updates</p>
            </div>
            <span className="cd-count">{unreadCount} unread</span>
          </div>
          <div className="cd-list">
            {loading && announcements.length === 0 ? (
              <div className="cd-empty">Loading announcements...</div>
            ) : announcements.length === 0 ? (
              <div className="cd-empty">No announcements right now.</div>
            ) : announcements.slice(0, 5).map((item) => (
              <button type="button" className="cd-announcement-row" key={item.id || item._id} onClick={() => handleOpenAnnouncement(item)}>
                <span className={`cd-ann-dot ${item.isRead ? '' : 'unread'}`} />
                <span className="cd-row-content">
                  <strong>{item.title}</strong>
                  <small>{item.creatorName ? `${item.creatorName} · ` : ''}{formatDate(item.publishAt)}</small>
                </span>
                <span className="cd-row-end">
                  {item.attachments?.length > 0 && <Paperclip size={14} />}
                  {!item.isRead && <span className="cd-new">NEW</span>}
                </span>
              </button>
            ))}
          </div>
        </article>

        <article className="cd-card">
          <div className="cd-card-heading">
            <div className="cd-heading-icon blue"><ListChecks size={19} /></div>
            <div>
              <h2>My Tasks</h2>
              <p>Your assigned work</p>
            </div>
            <span className="cd-count">{pendingTasks.length} pending</span>
          </div>
          <div className="cd-task-stats">
            <div><strong>{myTasks.length}</strong><small>Total tasks</small></div>
            <div><strong>{completedTasks.length}</strong><small>Completed</small></div>
            <div><strong>{pendingTasks.length}</strong><small>Pending</small></div>
          </div>
          <div className="cd-list">
            {loading && tasks.length === 0 ? (
              <div className="cd-empty">Loading tasks...</div>
            ) : pendingTasks.length === 0 ? (
              <div className="cd-empty">No pending tasks assigned to you.</div>
            ) : pendingTasks.slice(0, 4).map((task) => (
              <div className="cd-task-row" key={task.id || task._id}>
                <Circle size={16} />
                <span className="cd-row-content">
                  <strong>{getTaskTitle(task)}</strong>
                  <small>{getDisplayValue(task.priority || task.taskType, 'Task')}</small>
                </span>
                {formatDate(task.dueDate) && <span className="cd-date">{formatDate(task.dueDate)}</span>}
              </div>
            ))}
          </div>
        </article>

        <article className="cd-card">
          <div className="cd-card-heading">
            <div className="cd-heading-icon green"><Activity size={19} /></div>
            <div>
              <h2>My Zone</h2>
              <p>Your personal work overview</p>
            </div>
          </div>
          <div className="cd-zone-content">
            <div className="cd-zone-progress">
              <div className="cd-zone-ring" style={{ '--progress': `${taskProgress}%` }}>
                <div><strong>{taskProgress}%</strong><small>Completed</small></div>
              </div>
            </div>
            <div className="cd-zone-details">
              <div><CheckCircle2 size={16} /><span>Completed</span><strong>{completedTasks.length}</strong></div>
              <div><Clock3 size={16} /><span>Remaining</span><strong>{pendingTasks.length}</strong></div>
            </div>
          </div>
          <p className="cd-zone-note">Based on your assigned tasks and their current status.</p>
        </article>

        <article className="cd-card cd-water-card">
          <div className="cd-card-heading">
            <div className="cd-heading-icon cyan"><Droplets size={19} /></div>
            <div>
              <h2>Water Reminder</h2>
              <p>Track your daily water intake</p>
            </div>
          </div>
          <div className="cd-water-body">
            <div className="cd-water-value"><strong>{waterCount}</strong><span>/ {WATER_GOAL} glasses</span></div>
            <div className="cd-water-track"><div style={{ width: `${waterProgress}%` }} /></div>
            <div className="cd-water-actions">
              <button type="button" onClick={() => updateWater(-1)} disabled={waterCount === 0} aria-label="Remove one glass"><Minus size={16} /></button>
              <span>{waterCount >= WATER_GOAL ? 'Daily goal reached!' : 'Glasses recorded today'}</span>
              <button type="button" onClick={() => updateWater(1)} disabled={waterCount >= 30} aria-label="Add one glass"><Plus size={16} /></button>
            </div>
          </div>
        </article>

        <article className="cd-card cd-brands">
          <div className="cd-card-heading">
            <div className="cd-heading-icon orange"><Building2 size={19} /></div>
            <div>
              <h2>My Brands</h2>
              <p>Your associated brands and companies</p>
            </div>
            <span className="cd-count">{brands.length} brands</span>
          </div>
          <div className="cd-brand-list">
            {loading && brands.length === 0 ? (
              <div className="cd-empty">Loading brands...</div>
            ) : brands.length === 0 ? (
              <div className="cd-empty">No associated brands found.</div>
            ) : brands.slice(0, 6).map((brand) => {
              const logo = brand.logo || brand.logoUrl || brand.logoURL
              return (
                <div className="cd-brand-row" key={brand._id || brand.id}>
                  <div className="cd-brand-logo">
                    {logo ? <img src={logo} alt={brand.name || brand.companyName || 'Brand'} /> : <Building2 size={19} />}
                  </div>
                  <div className="cd-row-content">
                    <strong>{brand.name || brand.companyName || brand.brandName || 'Unnamed brand'}</strong>
                    <small>{brand.category || brand.type || 'Company'}</small>
                  </div>
                  <ArrowUpRight size={16} />
                </div>
              )
            })}
          </div>
        </article>
      </section>

      {selectedAnnouncement && (
        <AnnouncementModal announcement={selectedAnnouncement} onClose={() => setSelectedAnnouncement(null)} />
      )}
    </main>
  )
}
