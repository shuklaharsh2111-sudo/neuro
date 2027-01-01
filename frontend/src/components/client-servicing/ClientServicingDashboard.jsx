
import { useMemo, useState } from 'react'
import TaskCards from '../TaskCards'
import NewTaskModal from '../NewTaskModal'
import '../../styles/client-servicing-dashboard.css'
import { getBrandHealth } from '../../data/dashboardData'

const BRAND_SLOTS = 7

const getBrandName = (brand) =>
    brand?.name || brand?.companyName || brand?.brandName || 'Unnamed Brand'

const getBrandLogo = (brand) =>
    brand?.logo || brand?.logoUrl || brand?.logoURL || ''

const getId = (value) => {
    if (value && typeof value === 'object') {
        return String(value._id || value.id || '')
    }
    return String(value || '')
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
        () => (Array.isArray(companies) ? companies.slice(0, BRAND_SLOTS) : []),
        [companies]
    )

    const brandSlots = Array.from({ length: BRAND_SLOTS }, (_, index) => ({
        id: `brand-slot-${index}`,
        brand: assignedBrands[index] || null,
    }))

    const assignedBrandIds = assignedBrands.map(getId)

    const visibleTasks = useMemo(() => {
        const today = new Date()
        today.setHours(0, 0, 0, 0)

        return (Array.isArray(tasks) ? tasks : []).filter((task) => {
            const companyId = getId(task.company)

            if (!assignedBrandIds.includes(companyId)) return false

            if (selectedBrandId && companyId !== selectedBrandId) return false

            const status = String(task.status || '').toLowerCase()

            if (['completed', 'approved', 'rejected'].includes(status)) {
                return false
            }

            if (!task.dueDate) return false

            const dueDate = new Date(task.dueDate)
            if (Number.isNaN(dueDate.getTime())) return false

            dueDate.setHours(0, 0, 0, 0)

            return dueDate <= today
        })
    }, [tasks, selectedBrandId, companies])

    const getTaskCompany = (task) => {
        const companyId = getId(task.company)

        return assignedBrands.find(
            (brand) => getId(brand) === companyId
        ) || (typeof task.company === 'object' ? task.company : null)
    }

    const handleBrandClick = (brand) => {
        const brandId = getId(brand)

        setSelectedBrandId((current) =>
            current === brandId ? null : brandId
        )
    }

    return (
        <main className="cs-dashboard">

            {/* Active Brands */}
            <section className="cs-active-brands">
                <div className="cs-section-header">
                    <h2>Active Brands</h2>
                </div>

                <div className="cs-brand-slots">
                    {brandSlots.map(({ id, brand }) => {
                        if (!brand) {
                            return (
                                <div
                                    className="cs-brand-item cs-brand-empty"
                                    key={id}
                                >
                                    <div className="cs-brand-circle cs-brand-placeholder" />
                                </div>
                            )
                        }

                        const name = getBrandName(brand)
                        const logo = getBrandLogo(brand)
                        const brandId = getId(brand)
                        const isSelected = selectedBrandId === brandId

                        const healthTasks = tasks.map(task => ({
                            ...task,
                            company: getId(task.company),
                        }))

                        const health = getBrandHealth(healthTasks, brandId)

                        return (
                            <button
                                type="button"
                                className={`cs-brand-item cs-brand-button ${isSelected ? 'active' : ''}`}
                                key={brandId}
                                onClick={() => handleBrandClick(brand)}
                                title={`Show ${name} tasks`}
                            >
                                <div className="cs-brand-identity">
                                    <div className="cs-brand-circle cs-brand-health"
                                        style={{ '--health-color': health.color }}
                                        title={`${health.label}${health.detail ? ` — ${health.detail}` : ''}`}
                                    >
                                        {logo ? (
                                            <img src={logo} alt={`${name} logo`} />
                                        ) : (
                                            <span className="cs-brand-initials">
                                                {brand.initials || name.slice(0, 2).toUpperCase()}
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

            {/* Dashboard Content */}
            <section className="cs-dashboard-content">

                {/* Left: Tasks */}
                <div className="cs-tasks-panel">
                    <div className="cs-panel-header">
                        <div>
                            <span className="cs-panel-eyebrow">TASK MANAGEMENT</span>
                            <h2>
                                {selectedBrandId
                                    ? getBrandName(
                                        assignedBrands.find(
                                            brand => getId(brand) === selectedBrandId
                                        )
                                    )
                                    : 'All Tasks'}
                            </h2>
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

                    <div className="cs-task-list">
                        {visibleTasks.length > 0 ? (
                            <TaskCards
                                tasks={visibleTasks}
                                onOpen={(task) => {
                                    setOpenTask({
                                        task,
                                        company: getTaskCompany(task),
                                    })
                                }}
                            />
                        ) : (
                            <div className="cs-empty-state">
                                <p>No tasks available.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Meetings */}
                <aside className="cs-meetings-panel">
                    <div className="cs-panel-header">
                        <div>
                            <span className="cs-panel-eyebrow">SCHEDULE</span>
                            <h2>Meetings</h2>
                        </div>
                    </div>

                    <div className="cs-meetings-content">
                        <div className="cs-meetings-empty-icon">
                            <span>◷</span>
                        </div>
                        <h3>No meetings to display</h3>
                        <p>Your scheduled meetings will appear here.</p>
                    </div>
                </aside>

            </section>

            {/* Task Modal */}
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
