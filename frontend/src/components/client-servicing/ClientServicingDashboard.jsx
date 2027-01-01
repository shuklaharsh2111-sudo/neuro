import { useMemo, useState } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import AddMeetingModal from '../meetings/AddMeetingModal'
import MeetingList from '../meetings/MeetingList'
import { useMeetings } from '../meetings/meetingUtils'
import TaskCards from '../TaskCards'
import DepartmentLoad from './DepartmentLoad'
import NewTaskModal from '../NewTaskModal'
import {
    isMine,
    awaitsApproval,
    isApprover,
    boxOf,
} from '../../utils/myTasks'
import '../../styles/client-servicing-dashboard.css'
import { getBrandHealth } from '../../data/dashboardData'

const BRAND_SLOTS = 7

const getBrandName = brand =>
    brand?.name || brand?.companyName || brand?.brandName || 'Unnamed Brand'

const getBrandLogo = brand =>
    brand?.logo || brand?.logoUrl || brand?.logoURL || ''

const getId = value => {
    if (value && typeof value === 'object') {
        return String(value._id || value.id || '')
    }
    return String(value || '')
}

const getInitials = name =>
    String(name || '')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0])
        .join('')
        .toUpperCase()

const getToday = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

const getDateKey = value => {
    if (!value) return ''
    if (typeof value === 'string') return value.slice(0, 10)

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

const uniqueTasks = list => {
    const map = new Map()
    list.forEach(task => map.set(getId(task), task))
    return [...map.values()]
}

const STATUS_META = [
    { key: 'new', label: 'New', color: '#64748b' },
    { key: 'progress', label: 'In Progress', color: '#0284c7' },
    { key: 'execution', label: 'Execution / QC', color: '#7c3aed' },
    { key: 'sent', label: 'Sent for Approval', color: '#f97316' },
    { key: 'revision', label: 'Revision', color: '#eab308' },
    { key: 'rejected', label: 'Rejected', color: '#ef4444' },
    { key: 'approved', label: 'Approved', color: '#10b981' },
]

function TaskDonut({ tasks, user }) {
    const counts = useMemo(() => {
        const result = {
            new: 0,
            progress: 0,
            execution: 0,
            sent: 0,
            revision: 0,
            rejected: 0,
            approved: 0,
        }

        tasks.forEach(task => {
            const status = boxOf(task, user)

            if (task.verdict === 'revision' || status === 'revision') {
                result.revision++
            } else if (task.verdict === 'reject' || status === 'rejected') {
                result.rejected++
            } else if (task.status === 'approved' || status === 'approved') {
                result.approved++
            } else if (awaitsApproval(task)) {
                if (isApprover(task, user)) {
                    result.execution++
                } else {
                    result.sent++
                }
            } else if (task.status === 'new' || status === 'new') {
                result.new++
            } else {
                result.progress++
            }
        })

        return result
    }, [tasks, user])

    const total = tasks.length
    let current = 0

    const gradient = total
        ? STATUS_META.map(item => {
            const start = current
            current += (counts[item.key] / total) * 100
            return `${item.color} ${start}% ${current}%`
        }).join(', ')
        : 'var(--cs-donut-empty) 0% 100%'

    return (
        <div className="cs-donut-wrap">
            <div
                className="cs-donut"
                style={{ '--cs-donut-gradient': `conic-gradient(${gradient})` }}
                role="img"
                aria-label={`${total} total tasks`}
            >
                <div className="cs-donut-inner">
                    <strong>{total}</strong>
                    <span>Total Tasks</span>
                </div>
            </div>

            <div className="cs-donut-divider" />

            <div className="cs-donut-legend">
                {STATUS_META.map(item => (
                    <div className="cs-legend-item" key={item.key}>
                        <span
                            className="cs-legend-dot"
                            style={{ '--legend-color': item.color }}
                        />
                        <span className="cs-legend-label">{item.label}</span>
                        <strong>{counts[item.key]}</strong>
                    </div>
                ))}
            </div>
        </div>
    )
}

function TaskPanel({
    title,
    eyebrow,
    tasks,
    companies,
    onOpen,
    emptyText,
    className = '',
}) {
    const groups = useMemo(() => {
        const map = new Map()

        tasks.forEach(task => {
            const companyId = getId(task.company)
            const company = companies.find(
                item => getId(item) === companyId
            ) || (typeof task.company === 'object' ? task.company : null)

            const key = companyId || 'unassigned'

            if (!map.has(key)) {
                map.set(key, { company, tasks: [] })
            }

            map.get(key).tasks.push(task)
        })

        return [...map.values()]
    }, [tasks, companies])

    return (
        <section className={`cs-task-box ${className}`}>
            <div className="cs-box-header">
                <div>
                    <span className="cs-panel-eyebrow">{eyebrow}</span>
                    <h3>{title}</h3>
                </div>
                <span className="cs-task-total">{tasks.length}</span>
            </div>

            <div className="cs-box-body">
                {tasks.length ? (
                    groups.map((group, index) => (
                        <div
                            className="cs-task-group"
                            key={getId(group.company) || index}
                        >
                            {groups.length > 1 && group.company && (
                                <div className="cs-task-group-title">
                                    {getBrandName(group.company)}
                                </div>
                            )}

                            <TaskCards
                                tasks={group.tasks}
                                brand={group.company || undefined}
                                onOpen={onOpen}
                            />
                        </div>
                    ))
                ) : (
                    <div className="cs-box-empty">{emptyText}</div>
                )}
            </div>
        </section>
    )
}

function MeetingsPanel({ companies }) {
    const { meetings, error, put } = useMeetings()
    const [adding, setAdding] = useState(false)
    // Stays here until its MOM is approved, so Join and Send MoM remain reachable.
    const active = meetings.filter(m => m.mom?.status !== 'approved' && (m.date >= getToday() || m.mine))

    return (
        <section className="cs-task-box cs-meetings-panel">
            <div className="cs-box-header">
                <div>
                    <span className="cs-panel-eyebrow">SCHEDULE</span>
                    <h3>Meetings</h3>
                </div>
                <button type="button" className="mtg-add" onClick={() => setAdding(true)}>
                    <Plus size={15} /> Add Meeting
                </button>
            </div>

            {active.length ? (
                <div className="cs-box-body">
                    <MeetingList meetings={active} all={meetings} onChange={put} />
                </div>
            ) : (
                <div className="cs-meetings-content">
                    <div className="cs-meetings-empty-icon">
                        <CalendarDays size={25} />
                    </div>
                    <h4>{error || 'No meetings to display'}</h4>
                    <p>Your upcoming meetings will appear here.</p>
                </div>
            )}

            {adding && <AddMeetingModal companies={companies} onSaved={m => { put(m); setAdding(false) }} onClose={() => setAdding(false)} />}
        </section>
    )
}

export default function ClientServicingDashboard({
    me,
    companies = [],
    tasks = [],
    onTaskSaved,
}) {
    const [selectedBrandId, setSelectedBrandId] = useState(null)
    const [openTask, setOpenTask] = useState(null)

    const assignedBrands = useMemo(
        () => Array.isArray(companies) ? companies.slice(0, BRAND_SLOTS) : [],
        [companies]
    )

    const allTasks = useMemo(
        () => Array.isArray(tasks) ? tasks : [],
        [tasks]
    )

    const workflowUser = useMemo(() => ({
        ...me,
        department: me?.department || me?.employment?.department || '',
    }), [me])

    const userId = getId(me?._id || me?.id)

    const assignedBrandIds = useMemo(
        () => assignedBrands.map(getId),
        [assignedBrands]
    )

    const healthTasks = useMemo(
        () => allTasks.map(task => ({
            ...task,
            company: getId(task.company),
        })),
        [allTasks]
    )

    const visibleTasks = useMemo(() => {
        return allTasks.filter(task => {
            const companyId = getId(task.company)

            if (!assignedBrandIds.includes(companyId)) return false
            if (selectedBrandId && companyId !== selectedBrandId) return false

            return true
        })
    }, [allTasks, assignedBrandIds, selectedBrandId])

    const myTasks = useMemo(
        () => uniqueTasks(
            visibleTasks.filter(task => isMine(task, workflowUser))
        ),
        [visibleTasks, workflowUser]
    )

    const executionTasks = useMemo(
        () => uniqueTasks(
            visibleTasks.filter(task =>
                awaitsApproval(task) && isApprover(task, workflowUser)
            )
        ),
        [visibleTasks, workflowUser]
    )

    const sentTasks = useMemo(
        () => uniqueTasks(
            visibleTasks.filter(task =>
                awaitsApproval(task) &&
                !isApprover(task, workflowUser) &&
                getId(task.createdBy) === userId
            )
        ),
        [visibleTasks, workflowUser, userId]
    )

    const today = getToday()

    const overdueTasks = useMemo(
        () => uniqueTasks(
            visibleTasks
                .filter(task => {
                    const status = String(task.status || '').toLowerCase()
                    const dueDate = getDateKey(task.dueDate)

                    return (
                        dueDate &&
                        dueDate <= today &&
                        !['completed', 'approved'].includes(status)
                    )
                })
                .sort((a, b) =>
                    getDateKey(a.dueDate).localeCompare(getDateKey(b.dueDate))
                )
        ),
        [visibleTasks, today]
    )

    const getTaskCompany = task => {
        const companyId = getId(task.company)

        return assignedBrands.find(
            brand => getId(brand) === companyId
        ) || (typeof task.company === 'object' ? task.company : null)
    }

    const openTaskModal = task => {
        setOpenTask({
            task,
            company: getTaskCompany(task),
        })
    }

    const brandSlots = Array.from({ length: BRAND_SLOTS }, (_, index) => ({
        id: `brand-slot-${index}`,
        brand: assignedBrands[index] || null,
    }))

    const selectedBrand = assignedBrands.find(
        brand => getId(brand) === selectedBrandId
    )

    return (
        <main className="cs-dashboard">
            <section className="cs-active-brands">
                <div className="cs-section-header">
                    <div>
                        <span className="cs-panel-eyebrow">YOUR PORTFOLIO</span>
                        <h2>Active Brands</h2>
                    </div>

                    {selectedBrandId && (
                        <button
                            type="button"
                            className="cs-clear-filter"
                            onClick={() => setSelectedBrandId(null)}
                        >
                            Show All
                        </button>
                    )}
                </div>

                <div className="cs-brand-slots">
                    {brandSlots.map(({ id, brand }) => {
                        if (!brand) {
                            return (
                                <div
                                    className="cs-brand-item cs-brand-empty"
                                    key={id}
                                    title="No brand assigned yet"
                                >
                                    <div className="cs-brand-circle cs-brand-placeholder" />
                                </div>
                            )
                        }

                        const name = getBrandName(brand)
                        const logo = getBrandLogo(brand)
                        const brandId = getId(brand)
                        const isSelected = selectedBrandId === brandId
                        const health = getBrandHealth(healthTasks, brandId)

                        return (
                            <button
                                type="button"
                                className={`cs-brand-item cs-brand-button ${isSelected ? 'active' : ''}`}
                                key={brandId}
                                onClick={() => setSelectedBrandId(current =>
                                    current === brandId ? null : brandId
                                )}
                                title={`Filter tasks by ${name}`}
                                aria-pressed={isSelected}
                            >
                                <div className="cs-brand-identity">
                                    <div
                                        className="cs-brand-circle cs-brand-health"
                                        style={{ '--health-color': health.color }}
                                        title={`${health.label}${health.detail ? ` — ${health.detail}` : ''}`}
                                    >
                                        {logo ? (
                                            <img src={logo} alt={`${name} logo`} />
                                        ) : (
                                            <span className="cs-brand-initials">
                                                {brand.initials || getInitials(name)}
                                            </span>
                                        )}
                                    </div>
                                    <span className="cs-brand-name">{name}</span>
                                </div>
                            </button>
                        )
                    })}
                </div>
            </section>

            <section className="cs-dashboard-top">
                <TaskPanel
                    title="Overdue & Due Today"
                    eyebrow="TASK DEADLINES"
                    tasks={overdueTasks}
                    companies={assignedBrands}
                    onOpen={openTaskModal}
                    emptyText="No overdue or due-today tasks."
                    className="cs-overdue-panel"
                />

                <MeetingsPanel companies={companies} />
            </section>

            <section className="cs-dashboard-bottom">
                <div className="cs-tasks-panel">
                    <div className="cs-panel-header">
                        <div>
                            <span className="cs-panel-eyebrow">TASK MANAGEMENT</span>
                            <h2>{selectedBrand ? getBrandName(selectedBrand) : 'My Tasks'}</h2>
                        </div>
                    </div>

                    <div className="cs-my-tasks-content">
                        <div className="cs-donut-panel">
                            <TaskDonut tasks={myTasks} user={workflowUser} />
                        </div>

                        <div className="cs-execution-panel">
                            <TaskPanel
                                title="Execution"
                                eyebrow="PENDING YOUR REVIEW"
                                tasks={executionTasks}
                                companies={assignedBrands}
                                onOpen={openTaskModal}
                                emptyText="No tasks waiting for your review."
                            />
                        </div>
                    </div>
                </div>

                <div className="cs-sent-column">
                    <TaskPanel
                        title="Sent for Approval"
                        eyebrow="AWAITING APPROVAL"
                        tasks={sentTasks}
                        companies={assignedBrands}
                        onOpen={openTaskModal}
                        emptyText="No tasks sent for approval."
                        className="cs-sent-panel"
                    />
                </div>
            </section>

            <DepartmentLoad brandId={selectedBrandId} tasks={tasks} />

            <section className="cs-department-load-full">
                <DepartmentLoad
                    brandId={selectedBrandId}
                    tasks={tasks}
                />
            </section>
            <section className="cs-dashboard-attendance-performance">
                <div className="cs-attendance-panel">
                    <AttendancePanel />
                </div>

                <div className="cs-performance-panel">
                    <PerformanceZone
                        user={workflowUser}
                        companies={assignedBrands}
                        tasks={performanceTasks}
                        onTaskSaved={onTaskSaved}
                        zoneOnly
                    />
                </div>
            </section>
            <section className="cs-upcoming-brands">
                <div className="cs-section-header">
                    <div>
                        <span className="cs-panel-eyebrow">YOUR PIPELINE</span>
                        <h2>Upcoming Brands</h2>
                    </div>
                    <span className="cs-upcoming-count">
                        {upcomingBrands.length}
                    </span>
                </div>

                <div className="cs-upcoming-grid">
                    {upcomingLoading ? (
                        <div className="cs-upcoming-empty">
                            Loading upcoming brands...
                        </div>
                    ) : upcomingBrands.length === 0 ? (
                        <div className="cs-upcoming-empty">
                            No upcoming brands available.
                        </div>
                    ) : (
                        upcomingBrands.map(brand => {
                            const name = getBrandName(brand)
                            const logo = getBrandLogo(brand)

                            return (
                                <div className="cs-upcoming-card" key={getId(brand)}>
                                    <div className="cs-upcoming-logo">
                                        {logo ? (
                                            <img src={logo} alt={`${name} logo`} />
                                        ) : (
                                            <span>{getInitials(name)}</span>
                                        )}
                                    </div>

                                    <div className="cs-upcoming-details">
                                        <strong>{name}</strong>
                                        <span>{brand.industry || 'Industry not specified'}</span>
                                        <small>{brand.sector || 'Sector not specified'}</small>
                                    </div>

                                    <span className="cs-upcoming-status">
                                        {brand.ownership?.status}
                                    </span>
                                </div>
                            )
                        })
                    )}
                </div>
            </section>
            {openTask && (
                <NewTaskModal
                    key={getId(openTask.task)}
                    user={me}
                    task={openTask.task}
                    company={openTask.company}
                    onClose={() => setOpenTask(null)}
                    onSaved={() => {
                        setOpenTask(null)
                        onTaskSaved?.()
                    }}
                />
            )}
        </main>
    )
}