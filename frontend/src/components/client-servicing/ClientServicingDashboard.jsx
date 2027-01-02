
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import PerformanceZone from '../PerformanceZone'
import { CalendarDays, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import AddMeetingModal from '../meetings/AddMeetingModal'
import MeetingList from '../meetings/MeetingList'
import { useMeetings } from '../meetings/meetingUtils'
import TaskCards from '../TaskCards'
import DepartmentLoad from './DepartmentLoad'
import BrandHealth from './BrandHealth'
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
    { key: 'execution', label: 'To Do List', color: '#7c3aed' },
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
    headerAction = null,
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

                <div className="cs-task-header-actions">
                    {headerAction}
                    <span className="cs-task-total">{tasks.length}</span>
                </div>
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

    const active = meetings.filter(
        meeting =>
            meeting.mom?.status !== 'approved' &&
            (meeting.date >= getToday() || meeting.mine)
    )

    return (
        <section className="cs-task-box cs-meetings-panel">
            <div className="cs-box-header">
                <div>
                    <span className="cs-panel-eyebrow">SCHEDULE</span>
                    <h3>My Meetings</h3>
                </div>

                <button
                    type="button"
                    className="mtg-add"
                    onClick={() => setAdding(true)}
                >
                    <Plus size={15} /> Add Meeting
                </button>
            </div>

            {active.length ? (
                <div className="cs-box-body">
                    <MeetingList
                        meetings={active}
                        all={meetings}
                        onChange={put}
                    />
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

            {adding && (
                <AddMeetingModal
                    companies={companies}
                    onSaved={meeting => {
                        put(meeting)
                        setAdding(false)
                    }}
                    onClose={() => setAdding(false)}
                />
            )}
        </section>
    )
}

function getLocalDateKey(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

const getWeekRange = (offset = 0) => {
    const date = new Date()
    date.setHours(12, 0, 0, 0)

    const mondayOffset = (date.getDay() + 6) % 7
    date.setDate(date.getDate() - mondayOffset + (offset * 7))

    const start = getLocalDateKey(date)

    date.setDate(date.getDate() + 6)

    return {
        start,
        end: getLocalDateKey(date),
    }
}

const formatShortDate = dateKey =>
    new Date(`${dateKey}T12:00:00`).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
    })

const getTomorrowDate = () => {
    const date = new Date()
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() + 1)
    return getLocalDateKey(date)
}

function AttendancePanel() {
    const [days, setDays] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        const loadAttendance = async () => {
            try {
                setLoading(true)
                setError('')

                const today = new Date()

                const dates = Array.from({ length: 7 }, (_, index) => {
                    const date = new Date(today)
                    date.setHours(12, 0, 0, 0)
                    date.setDate(today.getDate() - (6 - index))
                    return date
                }).reverse()

                const months = [...new Set(
                    dates.map(date =>
                        getLocalDateKey(date).slice(0, 7)
                    )
                )]

                const responses = await Promise.all(
                    months.map(month =>
                        axios.get('/api/my-attendance/monthly', {
                            params: { month },
                            withCredentials: true,
                        })
                    )
                )

                const records = responses.flatMap(
                    response => response.data?.days || []
                )

                const recordMap = new Map(
                    records.map(record => [
                        getLocalDateKey(
                            new Date(`${record.date}T12:00:00`)
                        ),
                        record,
                    ])
                )

                const result = dates.map(date => {
                    const key = getLocalDateKey(date)

                    return {
                        date: key,
                        record: recordMap.get(key) || null,
                    }
                })

                if (active) setDays(result)
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                        'Unable to load attendance'
                    )
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        loadAttendance()

        return () => {
            active = false
        }
    }, [])

    return (
        <section className="cs-task-box cs-last-seven-attendance">
            <div className="cs-box-header">
                <div>
                    <span className="cs-panel-eyebrow">PERSONAL OVERVIEW</span>
                    <h3>Last 7 Days Attendance</h3>
                </div>
                <CalendarDays size={19} />
            </div>

            <div className="cs-attendance-list">
                {loading ? (
                    <div className="cs-box-empty">
                        Loading attendance...
                    </div>
                ) : error ? (
                    <div className="cs-box-empty">{error}</div>
                ) : (
                    days.map(({ date, record }) => {
                        const formattedDate = new Date(
                            `${date}T12:00:00`
                        ).toLocaleDateString('en-IN', {
                            weekday: 'short',
                            day: '2-digit',
                            month: 'short',
                        })

                        const status = record?.status || 'No Record'

                        const statusClass = status
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '')

                        return (
                            <div
                                className="cs-attendance-row"
                                key={date}
                            >
                                <div className="cs-attendance-date">
                                    <strong>{formattedDate}</strong>
                                    <span>
                                        {record?.loginTime || '--:--'}
                                        {' - '}
                                        {record?.logoutTime || '--:--'}
                                    </span>
                                </div>

                                <div className="cs-attendance-info">
                                    {record?.workingHours && (
                                        <span>{record.workingHours}</span>
                                    )}

                                    <span
                                        className={`cs-attendance-status ${statusClass}`}
                                    >
                                        {status}
                                    </span>
                                </div>
                            </div>
                        )
                    })
                )}
            </div>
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
    const [overduePeriod, setOverduePeriod] = useState('today')
    const [openTask, setOpenTask] = useState(null)
    const [upcomingBrands, setUpcomingBrands] = useState([])
    const [upcomingLoading, setUpcomingLoading] = useState(true)

    useEffect(() => {
        let active = true

        const loadUpcomingBrands = async () => {
            try {
                setUpcomingLoading(true)

                const response = await axios.get('/api/companies', {
                    withCredentials: true,
                })

                const data =
                    response.data?.companies || response.data || []

                if (active) {
                    setUpcomingBrands(
                        (Array.isArray(data) ? data : []).filter(company =>
                            ['Prospect', 'Onboarding'].includes(
                                company.ownership?.status
                            )
                        )
                    )
                }
            } catch (error) {
                console.error(
                    'Unable to load upcoming brands:',
                    error
                )

                if (active) setUpcomingBrands([])
            } finally {
                if (active) setUpcomingLoading(false)
            }
        }

        loadUpcomingBrands()

        return () => {
            active = false
        }
    }, [])

    const assignedBrands = useMemo(
        () => Array.isArray(companies)
            ? companies.slice(0, BRAND_SLOTS)
            : [],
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
            if (selectedBrandId && companyId !== selectedBrandId) {
                return false
            }

            return true
        })
    }, [allTasks, assignedBrandIds, selectedBrandId])

    const performanceTasks = useMemo(
        () => allTasks.filter(task =>
            assignedBrandIds.includes(getId(task.company))
        ),
        [allTasks, assignedBrandIds]
    )

    const myTasks = useMemo(
        () => uniqueTasks(
            visibleTasks.filter(task =>
                isMine(task, workflowUser)
            )
        ),
        [visibleTasks, workflowUser]
    )

    const executionTasks = useMemo(
        () => uniqueTasks(
            visibleTasks.filter(task =>
                awaitsApproval(task) &&
                isApprover(task, workflowUser)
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

    const tomorrow = getTomorrowDate()
    const thisWeekRange = getWeekRange(0)
    const nextWeekRange = getWeekRange(1)

    const overdueTasks = useMemo(() => {
        let startDate = ''
        let endDate = ''

        if (overduePeriod === 'today') {
            endDate = today
        } else if (overduePeriod === 'tomorrow') {
            startDate = tomorrow
            endDate = tomorrow
        } else if (overduePeriod === 'thisWeek') {
            startDate = thisWeekRange.start
            endDate = thisWeekRange.end
        } else if (overduePeriod === 'nextWeek') {
            startDate = nextWeekRange.start
            endDate = nextWeekRange.end
        }

        return uniqueTasks(
            visibleTasks
                .filter(task => {
                    const status = String(task.status || '').toLowerCase()
                    const dueDate = getDateKey(task.dueDate)

                    if (
                        !dueDate ||
                        ['completed', 'approved'].includes(status)
                    ) {
                        return false
                    }

                    if (overduePeriod === 'today') {
                        return dueDate <= today
                    }

                    return dueDate >= startDate && dueDate <= endDate
                })
                .sort((a, b) =>
                    getDateKey(a.dueDate).localeCompare(
                        getDateKey(b.dueDate)
                    )
                )
        )
    }, [
        visibleTasks,
        today,
        tomorrow,
        overduePeriod,
        thisWeekRange.start,
        thisWeekRange.end,
        nextWeekRange.start,
        nextWeekRange.end,
    ])

    const getTaskCompany = task => {
        const companyId = getId(task.company)

        return assignedBrands.find(
            brand => getId(brand) === companyId
        ) || (
                typeof task.company === 'object'
                    ? task.company
                    : null
            )
    }

    const openTaskModal = task => {
        setOpenTask({
            task,
            company: getTaskCompany(task),
        })
    }

    const brandSlots = Array.from(
        { length: BRAND_SLOTS },
        (_, index) => ({
            id: `brand-slot-${index}`,
            brand: assignedBrands[index] || null,
        })
    )

    const selectedBrand = assignedBrands.find(
        brand => getId(brand) === selectedBrandId
    )

    return (
        <main className="cs-dashboard">
            <section className="cs-active-brands">
                <div className="cs-section-header">
                    <div>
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
                        const health = getBrandHealth(
                            healthTasks,
                            brandId
                        )

                        return (
                            <button
                                type="button"
                                className={`cs-brand-item cs-brand-button ${isSelected ? 'active' : ''}`}
                                key={brandId}
                                onClick={() =>
                                    setSelectedBrandId(current =>
                                        current === brandId
                                            ? null
                                            : brandId
                                    )
                                }
                                title={`Filter tasks by ${name}`}
                                aria-pressed={isSelected}
                            >
                                <div className="cs-brand-identity">
                                    <div
                                        className="cs-brand-circle cs-brand-health"
                                        style={{
                                            '--health-color': health.color,
                                        }}
                                        title={`${health.label}${health.detail ? ` — ${health.detail}` : ''}`}
                                    >
                                        {logo ? (
                                            <img
                                                src={logo}
                                                alt={`${name} logo`}
                                            />
                                        ) : (
                                            <span className="cs-brand-initials">
                                                {brand.initials || getInitials(name)}
                                            </span>
                                        )}
                                    </div>

                                    <span className="cs-brand-name">
                                        {name}
                                    </span>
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
                    emptyText="No tasks available for this date range."
                    className="cs-overdue-panel"
                    headerAction={
                        <div className="cs-overdue-date-navigation">
                            <button
                                type="button"
                                className="cs-overdue-date-arrow"
                                onClick={() => {
                                    const periods = ['today', 'tomorrow', 'thisWeek', 'nextWeek']
                                    const index = periods.indexOf(overduePeriod)
                                    setOverduePeriod(periods[Math.max(0, index - 1)])
                                }}
                                disabled={overduePeriod === 'today'}
                                aria-label="Previous date range"
                            >
                                <ChevronLeft size={16} />
                            </button>

                            <span className="cs-overdue-date-label">
                                {overduePeriod === 'today' && (
                                    <>Today · {formatShortDate(today)}</>
                                )}

                                {overduePeriod === 'tomorrow' && (
                                    <>Tomorrow · {formatShortDate(tomorrow)}</>
                                )}

                                {overduePeriod === 'thisWeek' && (
                                    <>This Week · {formatShortDate(thisWeekRange.start)} - {formatShortDate(thisWeekRange.end)}</>
                                )}

                                {overduePeriod === 'nextWeek' && (
                                    <>Next Week · {formatShortDate(nextWeekRange.start)} - {formatShortDate(nextWeekRange.end)}</>
                                )}
                            </span>

                            <button
                                type="button"
                                className="cs-overdue-date-arrow"
                                onClick={() => {
                                    const periods = ['today', 'tomorrow', 'thisWeek', 'nextWeek']
                                    const index = periods.indexOf(overduePeriod)
                                    setOverduePeriod(periods[Math.min(periods.length - 1, index + 1)])
                                }}
                                disabled={overduePeriod === 'nextWeek'}
                                aria-label="Next date range"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    }
                />

                <MeetingsPanel companies={companies} />
            </section>

            <section className="cs-dashboard-bottom">
                <div className="cs-tasks-panel">
                    <div className="cs-panel-header">
                        <div>
                            <span className="cs-panel-eyebrow">
                                TASK MANAGEMENT
                            </span>
                            <h2>
                                {selectedBrand
                                    ? getBrandName(selectedBrand)
                                    : 'My Tasks'}
                            </h2>
                        </div>
                    </div>

                    <div className="cs-my-tasks-content">
                        <div className="cs-donut-panel">
                            <TaskDonut
                                tasks={myTasks}
                                user={workflowUser}
                            />
                        </div>

                        <div className="cs-execution-panel">
                            <TaskPanel
                                title="To Do list"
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
                        <span className="cs-panel-eyebrow">
                            YOUR PIPELINE
                        </span>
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
                                <div
                                    className="cs-upcoming-card"
                                    key={getId(brand)}
                                >
                                    <div className="cs-upcoming-logo">
                                        {logo ? (
                                            <img
                                                src={logo}
                                                alt={`${name} logo`}
                                            />
                                        ) : (
                                            <span>
                                                {getInitials(name)}
                                            </span>
                                        )}
                                    </div>

                                    <div className="cs-upcoming-details">
                                        <strong>{name}</strong>
                                        <span>
                                            {brand.industry || 'Industry not specified'}
                                        </span>
                                        <small>
                                            {brand.sector || 'Sector not specified'}
                                        </small>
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

            <BrandHealth
                companies={companies}
                tasks={healthTasks}
            />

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
