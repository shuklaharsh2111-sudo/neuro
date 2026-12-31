
import { useState } from 'react'
import StatCard from '../StatCard'
import TaskCards from '../TaskCards'
import NewTaskModal from '../NewTaskModal'
import { getCompanyOverdueTasks } from '../../data/dashboardData'
import '../../styles/client-servicing-dashboard.css'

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

const getToday = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

export default function ClientServicingDashboard({
    me,
    companies = [],
    tasks = [],
    onTaskSaved,
}) {
    const [openTask, setOpenTask] = useState(null)

    const assignedBrands = Array.isArray(companies)
        ? companies.slice(0, BRAND_SLOTS)
        : []

    const today = getToday()

    const getBrandTasks = (brand) => {
        const brandId = getId(brand)

        const brandTasks = tasks.filter(
            (task) => getId(task.company) === brandId
        )

        const overdueTasks = getCompanyOverdueTasks(tasks, brandId)

        const todayTasks = brandTasks.filter((task) => {
            const status = String(task.status || '').toLowerCase()
            const dueDate = String(task.dueDate || '').slice(0, 10)

            return (
                dueDate === today &&
                !['completed', 'approved'].includes(status)
            )
        })

        const uniqueTasks = (list) => {
            const map = new Map()
            list.forEach((task) => {
                map.set(getId(task), task)
            })
            return [...map.values()]
        }

        return {
            overdue: uniqueTasks(overdueTasks),
            today: uniqueTasks(todayTasks),
        }
    }

    return (
        <main className="cs-dashboard">
            <section className="cs-active-brands">
                <div className="cs-section-header">
                    <div>
                        <span className="cs-eyebrow">YOUR PORTFOLIO</span>
                        <h2>Active Brands</h2>
                    </div>

                    <span className="cs-brand-count">
                        {assignedBrands.length}/{BRAND_SLOTS} Assigned
                    </span>
                </div>

                {assignedBrands.length ? (
                    <div className="cs-brand-slots">
                        {assignedBrands.map((brand) => {
                            const name = getBrandName(brand)
                            const logo = getBrandLogo(brand)
                            const { overdue, today: todayTasks } = getBrandTasks(brand)

                            return (
                                <article
                                    className="cs-brand-item"
                                    key={getId(brand)}
                                >
                                    <div className="cs-brand-identity">
                                        <div className="cs-brand-circle">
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

                                    <div className="cs-brand-task-sections">
                                        <section className="cs-task-section">
                                            {overdue.length > 0 && (
                                                <TaskCards
                                                    tasks={overdue}
                                                    onOpen={task => setOpenTask({ task, company: brand })}
                                                />
                                            )}
                                        </section>

                                        <section className="cs-task-section">
                                            {todayTasks.length > 0 && (
                                                <TaskCards
                                                    tasks={todayTasks}
                                                    onOpen={task => setOpenTask({ task, company: brand })}
                                                />
                                            )}
                                        </section>
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                ) : (
                    <p className="cs-no-brands">No brands assigned to you yet.</p>
                )}
            </section>

            {openTask && (
                <NewTaskModal
                    key={getId(openTask.task)}
                    user={me}
                    task={openTask.task}
                    company={openTask.company}
                    onClose={() => setOpenTask(null)}
                    onSaved={onTaskSaved}
                />
            )}
        </main>
    )
}
