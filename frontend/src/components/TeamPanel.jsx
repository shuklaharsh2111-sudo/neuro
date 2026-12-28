import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import TaskCards from './TaskCards'
import NewTaskModal from './NewTaskModal'
import { isManager } from '../utils/roles'
import '../styles/teampanel.css'

const SECTIONS = [
  { title: 'Team Tasks', stages: [['new', 'New', '#64748b'], ['wip', 'WIP', '#0284c7'], ['completed', 'Completed', '#059669']] },
  { title: 'Team Task Status', stages: [['pending', 'Approval Pending', '#f97316'], ['approved', 'Approved', '#059669'], ['revision', 'Revision', '#d97706'], ['rejection', 'Rejection', '#dc2626']] },
]

// Which column a task belongs to. A rejection or revision on any current attachment wins over its status.
const stageOf = (task) => {
  if (task.status === 'approved') return 'approved'
  const verdicts = (task.submissions || []).flatMap((s) =>
    [...(s?.files || []).map((n) => `f:${n}`), ...(s?.links || []).map((u) => `l:${u}`)]
      .flatMap((key) => Object.values(s.reviews?.[key] || {})))
  if (verdicts.includes('rejected')) return 'rejection'
  if (verdicts.includes('revision')) return 'revision'
  return { new: 'new', in_progress: 'wip', completed: 'completed' }[task.status]
}

const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

function Face({ person, className }) {
  return person?.avatar
    ? <img className={className} src={person.avatar} alt="" />
    : <span className={className}>{initials(person?.name) || '—'}</span>
}

// Only people on a task may change it (same rule as the backend).
const isOnTask = (task, user) => {
  const id = String(user?.id || user?._id)
  return [task.assignedTo, task.createdBy, ...(task.members || [])].some((x) => String(x) === id) ||
    (isManager(user) && (task.departments || []).some((d) =>
      d.name.toLowerCase() === String(user.department).trim().toLowerCase()))
}

// For a department manager: who is in the team and what they are working on.
export default function TeamPanel({ user, companies = [], onTaskSaved }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [open, setOpen] = useState(null)

  const load = useCallback(() => {
    axios.get('/api/tasks/department', { withCredentials: true })
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load your team.'))
  }, [])

  useEffect(() => { load() }, [load])

  if (error) return <p className="muted">{error}</p>
  if (!data) return <p className="muted">Loading team…</p>

  if (!data.members.length && !data.queue?.length) return <p className="muted">No members are assigned to you yet. Ask an admin to assign them.</p>

  // A task counts for a person when they are listed on it.
  const isOn = (task, id) => (task.people || []).some((p) => String(p.id) === id)
  const shown = selected ? data.tasks.filter((t) => isOn(t, selected)) : data.tasks

  return (
    <div className="tp">
      <div className="tp-card tp-people">
        <button type="button" className="tp-all" aria-pressed={!selected} onClick={() => setSelected('')}>
          <span>ALL TEAM</span><strong>{data.tasks.length}</strong>
        </button>
        <div className="tp-members">
          {data.members.map((m) => (
            <button key={m.id} type="button" className="tp-member" title={m.designation}
              aria-pressed={selected === m.id} onClick={() => setSelected(selected === m.id ? '' : m.id)}>
              <Face person={m} className="tp-face" />
              <span>{m.name}</span>
              <b>{data.tasks.filter((t) => isOn(t, m.id)).length}</b>
            </button>
          ))}
        </div>
      </div>

      <section className="tp-section">
        <header>
          <h2>Waiting for your department</h2>
          <span>{data.queue?.length || 0} items</span>
        </header>
        <div className="tp-card tp-list">
          {(data.queue || []).map((task) => (
            <TaskCards key={task.id} tasks={[task]} brand={companies.find((c) => c.id === task.company) || {}} onOpen={setOpen} />
          ))}
          {!data.queue?.length && <p className="muted">No tasks</p>}
        </div>
      </section>

      {SECTIONS.map((section) => {
        const columns = section.stages.map(([id, label, color]) => (
          // Approval Pending: work is completed but not yet approved, rejected or sent for revision.
          { id, label, color, tasks:
            shown.filter((t) => stageOf(t) === (id === 'pending' ? 'completed' : id)) }))
        return (
          <section key={section.title} className="tp-section">
            <header>
              <h2>{section.title}</h2>
              <span>{columns.reduce((n, c) => n + c.tasks.length, 0)} items</span>
            </header>
            <div className="tp-card tp-columns">
              {columns.map((column) => (
                <div key={column.id} className="tp-column" style={{ '--stage': column.color }}>
                  <h3>{column.label.toUpperCase()}<b>{column.tasks.length}</b></h3>
                  <div className="tp-list">
                    {column.tasks.map((task) => (
                      <TaskCards key={task.id} tasks={[task]} brand={companies.find((c) => c.id === task.company) || {}} onOpen={setOpen} />
                    ))}
                    {!column.tasks.length && <p className="muted">No tasks</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )
      })}

      {open && (
        <NewTaskModal key={open.id} user={user} task={open} company={companies.find((c) => c.id === open.company)}
          readOnly={!isOnTask(open, user)} onClose={() => setOpen(null)}
          onSaved={() => { load(); onTaskSaved?.() }} />
      )}
    </div>
  )
}
