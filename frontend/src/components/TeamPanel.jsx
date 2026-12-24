import { useEffect, useState } from 'react'
import axios from 'axios'
import '../styles/teampanel.css'

const SECTIONS = [
  { title: 'Team Tasks', stages: [['new', 'New', '#64748b'], ['wip', 'WIP', '#0284c7'], ['completed', 'Completed', '#059669']] },
  { title: 'Team Task Status', stages: [['approved', 'Approved', '#059669'], ['revision', 'Revision', '#d97706'], ['rejection', 'Rejection', '#dc2626']] },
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

const formatTime = (time) => {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

function Face({ person, className }) {
  return person?.avatar
    ? <img className={className} src={person.avatar} alt="" />
    : <span className={className}>{initials(person?.name) || '—'}</span>
}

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

  if (!data.members.length) return <p className="muted">No members are assigned to you yet. Ask an admin to assign them.</p>

  // A task counts for a person when they are listed on it.
  const isOn = (task, id) => (task.people || []).some((p) => String(p.id) === id)
  const shown = selected ? data.tasks.filter((t) => isOn(t, selected)) : data.tasks
  // The face on a row: the picked person, otherwise the first team member on the task.
  const personFor = (task) => data.members.find((m) => (selected ? m.id === selected : isOn(task, m.id)))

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

      {SECTIONS.map((section) => {
        const columns = section.stages.map(([id, label, color]) => (
          { id, label, color, tasks: shown.filter((t) => stageOf(t) === id) }))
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
                    {column.tasks.map((task) => {
                      const person = personFor(task)
                      const brand = companies.find((c) => c.id === task.company)
                      const title = [brand?.name, task.title].filter(Boolean).join(' · ')
                      return (
                        <article key={task.id} className="tp-task">
                          <Face person={person} className="tp-photo" />
                          <span className="tp-text">
                            <strong title={title}>{title}</strong>
                            <small>{[person?.name, formatTime(task.dueTime)].filter(Boolean).join(' · ')}</small>
                          </span>
                          <i />
                        </article>
                      )
                    })}
                    {!column.tasks.length && <p className="muted">No tasks</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
