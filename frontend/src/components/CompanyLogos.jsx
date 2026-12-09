import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CirclePlus, Loader, CircleCheck, BadgeCheck, TriangleAlert } from 'lucide-react'
import StatCard from './StatCard'
import NewTaskModal from './NewTaskModal'
import TaskCards from './TaskCards'
import { getTaskStats, getCompanyOverdueTasks } from '../data/dashboardData'

const STATUS_COLUMNS = [
  { status: 'new', stat: 'new', label: 'New', icon: CirclePlus },
  { status: 'in_progress', stat: 'inProgress', label: 'Work in Progress', icon: Loader },
  { status: 'completed', stat: 'completed', label: 'Completed', icon: CircleCheck },
  { status: 'approved', stat: 'approved', label: 'Approved', icon: BadgeCheck },
]

const OVERDUE_DELAY_MS = 450
const BOXES_DELAY_MS = 900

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

export default function CompanyLogos({ user, companies = [], tasks = [], onTaskSaved }) {
  // First company is open by default so the section never looks empty.
  // `pickedId` is undefined until the person clicks a logo; null means they closed the panel.
  const [pickedId, setPickedId] = useState(undefined)
  const selectedId = pickedId === undefined ? (companies[0]?.id ?? null) : pickedId
  const [showOverdue, setShowOverdue] = useState(true)
  const [showBoxes, setShowBoxes] = useState(true)
  const [showNewTask, setShowNewTask] = useState(false)
  const [openTask, setOpenTask] = useState(null) // an existing task being viewed/edited

  const rowRef = useRef(null)
  const logoRefs = useRef({})
  const toastRef = useRef(null)
  const arrowRef = useRef(null)
  const timersRef = useRef([])

  const selected = companies.find((c) => c.id === selectedId)
  const companyTasks = selected ? tasks.filter((t) => t.company === selected.id) : []
  const stats = selected ? getTaskStats(companyTasks) : null
  const overdueTasks = selected ? getCompanyOverdueTasks(tasks, selected.id) : []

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

  useEffect(() => () => timersRef.current.forEach(clearTimeout), [])

  const select = (id) => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
    setShowOverdue(false)
    setShowBoxes(false)
    if (id === selectedId) {
      setPickedId(null)
      return
    }
    // Summary first, then the overdue box, then the task boxes.
    setPickedId(id)
    timersRef.current = [
      setTimeout(() => setShowOverdue(true), OVERDUE_DELAY_MS),
      setTimeout(() => setShowBoxes(true), BOXES_DELAY_MS),
    ]
  }

  const summary = stats && [
    { label: 'New Tasks', value: stats.new },
    { label: 'Work in Progress', value: stats.inProgress },
    { label: 'Completed Tasks', value: stats.completed },
    { label: 'Approved', value: stats.approved },
    { label: 'Overdue', value: stats.overdue },
  ]

  if (companies.length === 0) {
    return <p className="company-toast__none">No brands yet. An admin can add brands from the Admin panel.</p>
  }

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
            aria-label={`${selected.name} task details`}
          >
            <span className="company-toast__arrow" ref={arrowRef} />

            <div className="company-toast__head">
              <h3>{selected.name}</h3>
              <span>{stats.total} tasks in total</span>
            </div>

            <div className="company-toast__summary">
              <div className="stats-grid">
                {summary.map((card) => (
                  <StatCard key={card.label} {...card} />
                ))}
              </div>
            </div>

            {showOverdue && (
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
            )}

            {showBoxes && (
              <div className="company-toast__boxes">
                <div className="stats-grid">
                  {STATUS_COLUMNS.map((col) => (
                    <div key={col.status} className="status-col">
                      <StatCard
                        label={col.label}
                        value={stats[col.stat]}
                        icon={col.icon}
                        onAction={col.status === 'new' ? () => setShowNewTask(true) : undefined}
                        actionLabel={col.status === 'new' ? 'Add new task' : undefined}
                      />
                      <TaskCards
                        tasks={companyTasks.filter((t) => t.status === col.status)}
                        onOpen={setOpenTask}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {openTask && selected && (
        <NewTaskModal
          key={openTask.id}
          user={user}
          company={selected}
          task={openTask}
          onClose={() => setOpenTask(null)}
          onSaved={onTaskSaved}
        />
      )}

      {showNewTask && selected && (
        <NewTaskModal
          user={user}
          company={selected}
          onClose={() => setShowNewTask(false)}
          onSaved={onTaskSaved}
        />
      )}
    </div>
  )
}
