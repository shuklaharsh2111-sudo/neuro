import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CirclePlus, Loader, CircleCheck, BadgeCheck, TriangleAlert, Rocket } from 'lucide-react'
import StatCard from './StatCard'
import NewTaskModal from './NewTaskModal'
import TaskCards from './TaskCards'
import ConfirmMoveModal from './ConfirmMoveModal'
import axios from 'axios'
import { getTaskStats, getCompanyOverdueTasks, getBrandHealth, HEALTH_META } from '../data/dashboardData'
import { canCreateTask } from '../utils/roles'
import { awaitsApproval, isApprover } from '../utils/myTasks'

// Pending Approval holds only work this user is not the approver of. Work to approve ('qc') is not listed here.
const columnOf = (task, user) =>
  awaitsApproval(task) ? (isApprover(task, user) ? 'qc' : 'completed') : task.status

const STATUS_COLUMNS = [
  { status: 'new', stat: 'new', label: 'New', icon: CirclePlus },
  { status: 'in_progress', stat: 'inProgress', label: 'Work in Progress', icon: Loader },
  { status: 'completed', stat: 'completed', label: 'Pending Approval', icon: CircleCheck },
  { status: 'deployment', label: 'Deployment', icon: Rocket }, // no task reaches this stage yet
  { status: 'approved', stat: 'approved', label: 'Approved', icon: BadgeCheck },
]

const RANK = { new: 0, in_progress: 1, completed: 2, approved: 3 }
const LABEL = { new: 'New', in_progress: 'Work in Progress', completed: 'Pending Approval', approved: 'Approved' }

// What happens to the work when a task goes back to this stage.
const BACK_DETAIL = {
  new: 'resets it fully. All attachments, approvals and comments are cleared, and it will need to be started again.',
  in_progress: 'reopens it for work. All attachments and approvals are cleared so the work can be submitted again.',
  completed: 'takes away its approvals. Its attachments stay saved.',
}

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
  // `pickedId` is undefined until the person clicks a logo; null means they closed the panel.
  const [pickedId, setPickedId] = useState(undefined)
  // Brands now sit at the very top of the dashboard, so the detail panel starts closed and opens on click.
  const selectedId = pickedId === undefined ? null : pickedId
  const [showOverdue, setShowOverdue] = useState(true)
  const [showBoxes, setShowBoxes] = useState(true)
  const [showNewTask, setShowNewTask] = useState(false)
  const [openTask, setOpenTask] = useState(null) // an existing task being viewed/edited
  const [dragging, setDragging] = useState(null) // task being dragged
  const [overStatus, setOverStatus] = useState(null) // box the task is hovering over
  const [pendingMove, setPendingMove] = useState(null) // { task, to } waiting for the warning
  const [moveError, setMoveError] = useState('')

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

  // Sends the move to the server. Backwards moves are only sent after the person confirmed.
  const moveTask = async (task, to, confirm = false) => {
    setMoveError('')
    try {
      await axios.post(`/api/tasks/${task.id}/move`, { status: to, confirm }, { withCredentials: true })
      await onTaskSaved?.()
    } catch (err) {
      setMoveError(err.response?.data?.message || 'Could not move the task. Please try again.')
    }
  }

  const dropOn = (to) => {
    const task = dragging
    setDragging(null)
    setOverStatus(null)
    if (!task || task.status === to) return
    if (RANK[to] < RANK[task.status]) {
      setPendingMove({ task, to }) // going backwards: warn first
    } else {
      moveTask(task, to)
    }
  }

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
    { label: 'Work in Progress', value: companyTasks.filter((t) => columnOf(t, user) === 'in_progress').length },
    { label: 'Pending Approval', value: companyTasks.filter((t) => columnOf(t, user) === 'completed').length },
    { label: 'Approved', value: stats.approved },
    { label: 'Overdue', value: stats.overdue },
  ]

  if (companies.length === 0) {
    return (
      <p className="company-toast__none">
        {!['admin', 'superadmin'].includes(user?.role)
          ? 'No brands are assigned to you yet. Ask an admin to assign them in the Brands section.'
          : 'No brands yet. An admin can add brands from the Admin panel.'}
      </p>
    )
  }

  const selectedHealth = selected ? getBrandHealth(tasks, selected.id) : null

  return (
    <div>
      <ul className="health-legend" aria-label="Brand health colours">
        {Object.entries(HEALTH_META).map(([key, meta]) => (
          <li key={key}>
            <i style={{ background: meta.color }} />
            {meta.label}
          </li>
        ))}
      </ul>

      <div className="company-logos" ref={rowRef}>
        {companies.map((company) => {
          const health = getBrandHealth(tasks, company.id)
          return (
          <button
            key={company.id}
            ref={(el) => {
              logoRefs.current[company.id] = el
            }}
            type="button"
            className={`company-logo${selectedId === company.id ? ' company-logo--active' : ''}`}
            onClick={() => select(company.id)}
            aria-pressed={selectedId === company.id}
            aria-label={`${company.name}, ${health.label}`}
            title={`${company.name} · ${health.label} · ${health.detail}`}
            style={{ '--health': health.color }}
          >
            <span className={`company-logo__ring company-logo__ring--${health.key}`}>
              <CompanyLogo company={company} />
              {health.overdue > 0 && <b className="company-logo__count">{health.overdue}</b>}
            </span>
            <span className="company-logo__name">{company.name}</span>
          </button>
          )
        })}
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
              <h3>
                {selected.name}
                <em className="health-chip" style={{ '--health': selectedHealth.color }}>
                  {selectedHealth.label}
                </em>
              </h3>
              <span>{stats.total} tasks in total · {selectedHealth.detail}</span>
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
                          finish {formatDue(t.dueDate)} · {t.daysLate} {t.daysLate === 1 ? 'day' : 'days'} late
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {showBoxes && (
              <div className="company-toast__boxes">
                {moveError && (
                  <p className="move-error" role="alert">
                    <TriangleAlert size={14} />
                    <span>{moveError}</span>
                    <button type="button" onClick={() => setMoveError('')} aria-label="Dismiss">
                      ×
                    </button>
                  </p>
                )}
                <div className="stats-grid">
                  {STATUS_COLUMNS.map((col) => (
                    <div
                      key={col.status}
                      className={`status-col${overStatus === col.status && dragging?.status !== col.status ? ' status-col--over' : ''}`}
                      onDragOver={(e) => {
                        if (!dragging || col.status === 'deployment') return
                        e.preventDefault() // allow dropping here
                        e.dataTransfer.dropEffect = dragging.status === col.status ? 'none' : 'move'
                        if (overStatus !== col.status) setOverStatus(col.status)
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget)) setOverStatus(null)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        dropOn(col.status)
                      }}
                    >
                      <StatCard
                        label={col.label}
                        value={companyTasks.filter((t) => columnOf(t, user) === col.status).length}
                        icon={col.icon}
                        onAction={col.status === 'new' && canCreateTask(user) ? () => setShowNewTask(true) : undefined}
                        actionLabel={col.status === 'new' && canCreateTask(user) ? 'Add new task' : undefined}
                      />
                      <TaskCards
                        tasks={companyTasks.filter((t) => columnOf(t, user) === col.status)}
                        onOpen={setOpenTask}
                        onDragStart={(t) => {
                          setMoveError('')
                          setDragging(t)
                        }}
                        onDragEnd={() => {
                          setDragging(null)
                          setOverStatus(null)
                        }}
                        draggingId={dragging?.id}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {pendingMove && (
        <ConfirmMoveModal
          title={pendingMove.task.title}
          fromLabel={LABEL[pendingMove.task.status]}
          toLabel={LABEL[pendingMove.to]}
          detail={BACK_DETAIL[pendingMove.to]}
          onCancel={() => setPendingMove(null)}
          onConfirm={async () => {
            const { task, to } = pendingMove
            await moveTask(task, to, true)
            setPendingMove(null)
          }}
        />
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

      {showNewTask && selected && canCreateTask(user) && (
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
