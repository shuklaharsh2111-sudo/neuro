import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CirclePlus, Loader, CircleCheck, BadgeCheck, TriangleAlert } from 'lucide-react'
import StatCard from './StatCard'
import NewTaskModal from './NewTaskModal'
import { companies, getCompanyStats, getCompanyOverdueTasks } from '../data/dashboardData'

const PANEL_DELAY_MS = 650

const formatDue = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

function CompanyLogo({ company }) {
  return company.logo ? (
    <img className="company-logo__img" src={company.logo} alt={company.name} />
  ) : (
    <span className="company-logo__badge" style={{ background: company.color }}>
      {company.initials}
    </span>
  )
}

export default function CompanyLogos({ user }) {
  // First company is open by default so the section never looks empty.
  const [selectedId, setSelectedId] = useState(companies[0].id)
  const [showPanel, setShowPanel] = useState(true)
  const [showNewTask, setShowNewTask] = useState(false)

  const rowRef = useRef(null)
  const logoRefs = useRef({})
  const toastRef = useRef(null)
  const arrowRef = useRef(null)
  const timerRef = useRef(null)

  const selected = companies.find((c) => c.id === selectedId)
  const stats = selected ? getCompanyStats(selected.id) : null
  const overdueTasks = selected ? getCompanyOverdueTasks(selected.id) : []

  // Place the toast under the chosen logo and point its arrow at it.
  useLayoutEffect(() => {
    if (!selectedId) return undefined

    const place = () => {
      const row = rowRef.current
      const logo = logoRefs.current[selectedId]
      const toast = toastRef.current
      const arrow = arrowRef.current
      if (!row || !logo || !toast || !arrow) return
      const center = logo.offsetLeft + logo.offsetWidth / 2
      const width = toast.offsetWidth
      const left = Math.max(0, Math.min(center - width / 2, row.clientWidth - width))
      toast.style.left = `${left}px`
      arrow.style.left = `${center - left - 6}px`
    }

    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [selectedId])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const select = (id) => {
    clearTimeout(timerRef.current)
    if (id === selectedId) {
      setSelectedId(null)
      setShowPanel(false)
      return
    }
    // Counts pop up first, then the boxes slide in below.
    setSelectedId(id)
    setShowPanel(false)
    timerRef.current = setTimeout(() => setShowPanel(true), PANEL_DELAY_MS)
  }

  const counts = stats && [
    { label: 'New', value: stats.new, dot: '#60a5fa' },
    { label: 'Work in Progress', value: stats.inProgress, dot: '#fbbf24' },
    { label: 'Completed', value: stats.completed, dot: '#4ade80' },
    { label: 'Approved', value: stats.approved, dot: '#a78bfa' },
    { label: 'Overdue', value: stats.overdue, dot: '#f87171', bad: stats.overdue > 0 },
  ]

  return (
    <div>
      <div className="company-logos" ref={rowRef}>
        {companies.map((company) => (
          <button
            key={company.id}
            ref={(el) => {
              logoRefs.current[company.id] = el
            }}
            type="button"
            className={`company-logo${selectedId === company.id ? ' company-logo--active' : ''}`}
            onClick={() => select(company.id)}
            aria-pressed={selectedId === company.id}
            aria-label={company.name}
            title={company.name}
          >
            <CompanyLogo company={company} />
            <span className="company-logo__name">{company.name}</span>
          </button>
        ))}
      </div>

      {selected && (
        <div className="company-toast-wrap">
          <div
            key={selected.id}
            ref={toastRef}
            className="company-toast"
            role="status"
            aria-label={`${selected.name} task counts`}
          >
            <span className="company-toast__arrow" ref={arrowRef} />
            <div className="company-toast__counts">
              {counts.map((c) => (
                <div key={c.label} className="company-toast__item">
                  <b className={c.bad ? 'company-toast__value--bad' : ''}>{c.value}</b>
                  <span>
                    <i style={{ background: c.dot }} />
                    {c.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="company-toast__overdue">
              <div className="company-toast__overdue-head">
                <TriangleAlert size={13} />
                Overdue tasks
                <b>{overdueTasks.length}</b>
              </div>
              {overdueTasks.length === 0 ? (
                <p className="company-toast__none">No overdue tasks</p>
              ) : (
                <ul>
                  {overdueTasks.map((t) => (
                    <li key={t.id}>
                      <span className="company-toast__task">{t.title}</span>
                      <span className="company-toast__late">
                        due {formatDue(t.dueDate)} · {t.daysLate} {t.daysLate === 1 ? 'day' : 'days'} late
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {selected && showPanel && (
        <div className="company-panel company-panel--enter" key={`panel-${selected.id}`}>
          <div className="company-panel__head">
            <h3 className="company-panel__title">{selected.name}</h3>
            <span className="company-panel__meta">{stats.total} tasks in total</span>
          </div>
          <div className="stats-grid">
            <StatCard
              label="New"
              value={stats.new}
              icon={CirclePlus}
              onAction={() => setShowNewTask(true)}
              actionLabel="Add new task"
            />
            <StatCard label="Work in Progress" value={stats.inProgress} icon={Loader} />
            <StatCard label="Completed" value={stats.completed} icon={CircleCheck} />
            <StatCard label="Approved" value={stats.approved} icon={BadgeCheck} />
          </div>
        </div>
      )}

      {showNewTask && <NewTaskModal user={user} onClose={() => setShowNewTask(false)} />}
    </div>
  )
}
