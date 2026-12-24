import { useEffect, useState } from 'react'
import axios from 'axios'
import TaskCards from './TaskCards'
import '../styles/taskboard.css'

const isOpen = (t) => t.status === 'new' || t.status === 'in_progress'

// Read-only view for a department manager: who is in the team and what they are working on.
export default function TeamPanel({ companies = [] }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')

  useEffect(() => {
    axios.get('/api/tasks/department', { withCredentials: true })
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load your team.'))
  }, [])

  if (error) return <p className="muted">{error}</p>
  if (!data) return <p className="muted">Loading team…</p>

  // A task counts for a person when they are listed on it.
  const tasksOf = (id) => data.tasks.filter((t) => (t.people || []).some((p) => String(p.id) === id))
  const shown = selected ? tasksOf(selected) : data.tasks
  const today = new Date().toISOString().slice(0, 10)
  const isOverdue = (t) => isOpen(t) && t.dueDate && t.dueDate < today
  const stages = [
    ['New', '#64748b', (t) => t.status === 'new'],
    ['WIP', '#0284c7', (t) => t.status === 'in_progress'],
    ['QC', '#7c3aed', (t) => t.status === 'completed'],
    ['Approved', '#10b981', (t) => t.status === 'approved'],
  ]

  return (
    <div className="tb">
      <header className="tb-head">
        <h1>{data.department} Team</h1>
        <span className="muted">{data.members.length} people · {shown.filter(isOverdue).length} overdue</span>
      </header>

      <div className="tb-card team-people">
        <button type="button" className="tb-chip" aria-pressed={!selected} onClick={() => setSelected('')}>
          Everyone <b>{data.tasks.filter(isOpen).length}</b>
        </button>
        {data.members.map((m) => (
          <button key={m.id} type="button" className="tb-chip" title={m.designation}
            aria-pressed={selected === m.id} onClick={() => setSelected(m.id)}>
            {m.name} <b>{tasksOf(m.id).filter(isOpen).length}</b>
          </button>
        ))}
      </div>

      <div className="tb-card mt">
        {stages.map(([label, color, match]) => {
          const list = shown.filter(match)
          return (
            <section key={label} className="mt-col" style={{ '--stage': color }}>
              <h3>{label.toUpperCase()}<b>{list.length}</b></h3>
              <div className="mt-list">
                {list.map((task) => {
                  const brand = companies.find((c) => c.id === task.company)
                  return (
                    <div key={task.id} className="mt-task team-task">
                      <span className="mt-logo" title={brand?.name} style={{ background: brand?.color || '#94a3b8' }}>
                        {brand?.logo ? <img src={brand.logo} alt={brand.name} /> : brand?.initials || '—'}
                      </span>
                      <TaskCards tasks={[task]} />
                    </div>
                  )
                })}
                {!list.length && <p className="muted">No tasks</p>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
