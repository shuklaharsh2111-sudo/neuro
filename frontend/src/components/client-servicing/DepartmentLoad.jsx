import { useEffect, useState } from 'react'
import axios from 'axios'

const STAGES = [['new', 'New'], ['in_progress', 'WIP'], ['completed', 'In review']]
const COLORS = ['#6366f1', '#0891b2', '#059669', '#d97706', '#db2777', '#7c3aed', '#dc2626', '#0d9488']

// A smooth mountain through one point per stage, starting and ending on the ground.
// `max` is shared by all departments, so their heights can be compared.
function Mountain({ values, max, color }) {
  const points = [0, ...values, 0].map((v, i) => [i * 75, 100 - (v / max) * 85])
  const line = points.slice(1).reduce((d, [x, y], i) => {
    const [px, py] = points[i]
    const mid = (px + x) / 2
    return `${d} C ${mid} ${py}, ${mid} ${y}, ${x} ${y}`
  }, `M ${points[0][0]} ${points[0][1]}`)

  return (
    <svg viewBox="0 0 300 102" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line} Z`} fill={color} fillOpacity="0.22" />
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

// "My Team": one mountain graph for each department's open tasks, with its share of the workload.
export default function DepartmentLoad({ brandId, tasks }) {
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  // `tasks` is a dependency so the graph reloads after a task is saved.
  useEffect(() => {
    let live = true
    axios.get('/api/tasks/department-load', { params: brandId ? { company: brandId } : {}, withCredentials: true })
      .then(({ data }) => { if (live) { setRows(data); setError('') } })
      .catch((err) => { if (live) { setRows([]); setError(err.response?.data?.message || 'Could not load the team workload') } })
    return () => { live = false }
  }, [brandId, tasks])

  const total = rows.reduce((n, r) => n + r.tasks, 0)
  const share = (n) => (total ? Math.round((n / total) * 100) : 0)
  const countsOf = (r) => STAGES.map(([key]) => r.stages?.[key] || 0)
  const max = Math.max(1, ...rows.flatMap(countsOf))

  return (
    <section className="cs-task-box cs-team">
      <div className="cs-box-header">
        <div>
          <span className="cs-panel-eyebrow">DEPARTMENT WORKLOAD</span>
          <h3>My Team</h3>
        </div>
        <span className="cs-task-total">{total}</span>
      </div>
      {error && <div className="cs-box-empty">{error}</div>}
      {!error && !rows.length && <div className="cs-box-empty">No department tasks yet.</div>}
      <div className="cs-team-grid">
        {rows.map((r, i) => (
          <article key={r.department} className="cs-team-card">
            <header>
              <h4>{r.department}</h4>
              <span>{r.tasks} {r.tasks === 1 ? 'task' : 'tasks'} · {share(r.tasks)}%</span>
            </header>
            <div className="cs-team-plot" style={{ '--tone': COLORS[i % COLORS.length] }}>
              <Mountain values={countsOf(r)} max={max} color={COLORS[i % COLORS.length]} />
              {STAGES.map(([key, label], n) => {
                const count = countsOf(r)[n]
                const part = r.tasks ? Math.round((count / r.tasks) * 100) : 0
                // One hover area per peak; `tabIndex` lets a tap or the keyboard open it too.
                return (
                  <div key={key} className="cs-team-hit" style={{ left: `${12.5 + n * 25}%` }} tabIndex={0}
                    aria-label={`${r.department}, ${label}: ${count} open tasks`}>
                    <i style={{ top: `${((100 - (count / max) * 85) / 102) * 100}%` }} />
                    <span role="tooltip">
                      <strong>{r.department} · {label}</strong>
                      {count} {count === 1 ? 'task' : 'tasks'} ({part}% of this department)
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="cs-team-stages">
              {STAGES.map(([key, label]) => (
                <span key={key}>{label} <b>{r.stages?.[key] || 0}</b></span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
