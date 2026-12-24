import { decorateCompany } from '../data/dashboardData'
import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { X, Plus, RefreshCw, ListChecks } from 'lucide-react'
import TaskCards from './TaskCards'
import NewTaskModal from './NewTaskModal'

const api = { withCredentials: true }

const columns = [
    { id: 'new', title: 'New' },
    { id: 'in_progress', title: 'Work in Progress' },
    { id: 'completed', title: 'Completed' },
    { id: 'approved', title: 'Approved' },
]

export default function CompanyTasks({ company, user, onClose }) {
    const [tasks, setTasks] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [activeTask, setActiveTask] = useState(null)
    const [creating, setCreating] = useState(false)

    const loadTasks = useCallback(async () => {
        if (!company?.id) return
        setLoading(true)
        setError('')
        try {
            const { data } = await axios.get(
                `/api/tasks?company=${encodeURIComponent(company.id)}`,
                api
            )
            setTasks(Array.isArray(data) ? data : data.tasks || [])
        } catch (err) {
            setError(err.response?.data?.message || 'Could not load company tasks.')
        } finally {
            setLoading(false)
        }
    }, [company?.id])

    useEffect(() => {
        loadTasks()
    }, [loadTasks])

    const handleSaved = async () => {
        setActiveTask(null)
        setCreating(false)
        await loadTasks()
    }

    return (
        <section className="company-tasks">
            <header className="company-tasks__header">
                <div>
                    <h2><ListChecks size={20} /> {company.name} — Tasks</h2>
                    <p>All tasks linked to this brand.</p>
                </div>
                <div className="company-tasks__actions">
                    <button type="button" className="btn" onClick={loadTasks}>
                        <RefreshCw size={15} /> Refresh
                    </button>
                    <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>
                        <Plus size={15} /> New Task
                    </button>
                    <button type="button" className="btn" onClick={onClose}>
                        <X size={15} /> Close
                    </button>
                </div>
            </header>

            {error && <p className="form-error">{error}</p>}

            {loading ? (
                <p className="muted">Loading tasks…</p>
            ) : (
                <div className="company-tasks__board">
                    {columns.map(column => {
                        const list = tasks.filter(task => task.status === column.id)
                        return (
                            <section className="company-tasks__column" key={column.id}>
                                <header>
                                    <h3>{column.title}</h3>
                                    <span>{list.length}</span>
                                </header>
                                <TaskCards
                                    tasks={list}
                                    brand={decorateCompany(company)}
                                    onOpen={task => setActiveTask(task)}
                                />
                            </section>
                        )
                    })}
                </div>
            )}

            {(creating || activeTask) && (
                <div className="company-tasks__modal-inline">
                    <NewTaskModal
                        key={activeTask?.id || `new-${company.id}`}
                        user={user}
                        company={company}
                        task={activeTask}
                        onClose={() => {
                            setActiveTask(null)
                            setCreating(false)
                        }}
                        onSaved={handleSaved}
                    />
                </div>
            )}
        </section>
    )
}