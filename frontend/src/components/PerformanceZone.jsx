import { useEffect, useRef, useState } from 'react'
import { getTaskHealth, getCompanyOverdueTasks } from '../data/dashboardData'
import { isMine } from '../utils/myTasks'
import NewTaskModal from './NewTaskModal'
import TaskCards from './TaskCards'

const ROW = 58
const REFRESH_MS = 30000
const STORE = 'neuro.zoneTrail'
const ZONES = [
  { key: 'critical', name: 'Threat', note: 'Critical / Blocked', color: '#dc2626' },
  { key: 'watch', name: 'War', note: 'In Progress', color: '#0284c7' },
  { key: 'healthy', name: 'Safe', note: 'Healthy / Ready', color: '#059669' },
]
const centre = zone => ((zone + 0.5) * 100) / ZONES.length
const readTrail = () => {
  try { return JSON.parse(localStorage.getItem(STORE)) || {} } catch { return {} }
}

function Avatar({ user }) {
  return user.avatar
    ? <img className="pz-logo" src={user.avatar} alt="" />
    : <span className="pz-logo" style={{ background: '#475569' }}>{(user.name || '?').slice(0, 1).toUpperCase()}</span>
}

function Logo({ company }) {
  return company.logo
    ? <img className="pz-logo" src={company.logo} alt="" />
    : <span className="pz-logo" style={{ background: company.color }}>{company.initials}</span>
}

export default function PerformanceZone({ user, companies, tasks, onTaskSaved, zoneOnly = false, allOverdue = false }) {
  const [open, setOpen] = useState(null) // { task, company }
  const [trail, setTrail] = useState(readTrail) // brand id -> { from, to }
  // Only the signed-in person's tasks count here, not the whole company's.
  const own = tasks.filter(t => isMine(t, user))
  const id = String(user.id || user._id)
  const health = getTaskHealth(own)
  const zone = ZONES.findIndex(z => z.key === health.key)
  const people = zone >= 0 ? [{ id, health, zone }] : [] // no tasks -> no badge
  const overdue = companies
    .flatMap(company => getCompanyOverdueTasks(allOverdue ? tasks : own, company.id).map(task => ({ task, company })))
    .sort((a, b) => b.task.daysLate - a.task.daysLate)

  // Reload from the backend so profiles move when the data changes.
  const reload = useRef(onTaskSaved)
  useEffect(() => { reload.current = onTaskSaved })
  useEffect(() => {
    const timer = setInterval(() => reload.current?.(), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  // Remember the previous zone, to draw the trail after it changes.
  const changed = people.filter(b => trail[b.id]?.to !== b.zone)
  if (changed.length) {
    const next = { ...trail }
    changed.forEach(b => { next[b.id] = { from: trail[b.id]?.to ?? b.zone, to: b.zone } })
    setTrail(next)
  }
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(trail)) } catch { /* storage unavailable */ }
  }, [trail])

  const rows = people.map((b, i) => {
    const from = trail[b.id]?.from ?? b.zone
    return { ...b, from, y: i * ROW + ROW / 2 }
  })
  const height = Math.max(rows.length * ROW, 200)

  return (
    <div className="pz" style={zoneOnly ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}>
      <div className="pz-col">
        <header className="pz-title">
          <h2>Performance Zone</h2>
          <span className="pz-pill">{own.length} tasks</span>
          <span className="pz-legend">
            {ZONES.map(z => <span key={z.key}><i style={{ background: z.color }} />{z.name}</span>)}
          </span>
        </header>
        <section className="tb-card pz-card">
          <div className="pz-graph">
            <div className="pz-zones">
              {ZONES.map((zone, i) => (
                <div key={zone.key} className="pz-zone" style={{ '--zone': zone.color }}>
                  <h3>{zone.name.toUpperCase()} ZONE<b>{rows.filter(r => r.zone === i).length}</b></h3>
                  <p>{zone.note}</p>
                </div>
              ))}
            </div>
            <div className="pz-plot" style={{ height }}>
              <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
                {rows.filter(r => r.from !== r.zone).map(r => (
                  <path key={`${r.id}-${r.from}-${r.zone}`} className="pz-trail" stroke={ZONES[r.zone].color}
                    d={`M ${centre(r.from) - 9} ${r.y - 8} Q ${(centre(r.from) + centre(r.zone)) / 2} ${r.y + 10} ${centre(r.zone)} ${r.y}`} />
                ))}
              </svg>
              {rows.map(r => (
                <div key={r.id}>
                  {r.from !== r.zone && (
                    <i className="pz-dot" style={{ background: ZONES[r.zone].color, left: `${centre(r.from) - 9}%`, top: r.y - 8 }} />
                  )}
                  <div className="pz-badge" title={r.health.detail}
                    style={{ '--zone': ZONES[r.zone].color, left: `${centre(r.zone)}%`, top: r.y }}>
                    <Avatar user={user} />
                    <span>
                      <strong>{user.name}</strong>
                      <small>{r.from !== r.zone ? `${ZONES[r.from].name} → ${ZONES[r.zone].name}` : ZONES[r.zone].name}</small>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <footer className="pz-foot"><span>Based only on your own tasks.</span><span>Live trail history</span></footer>
        </section>
      </div>

      {!zoneOnly && <div className="pz-col">
        <header className="pz-title"><h2>Overdue</h2></header>
        <section className="pz-overdue">
          <h3>OVERDUE TASKS <b>{overdue.length}</b></h3>
          <div className="pz-scroll">
            {overdue.map(({ task, company }) => (
              <div key={task.id} className="pz-task">
                <span title={company.name}><Logo company={company} /></span>
                <TaskCards tasks={[task]} onOpen={() => setOpen({ task, company })} />
              </div>
            ))}
            {!overdue.length && <p className="muted">Nothing overdue.</p>}
          </div>
        </section>
      </div>}

      {open && (
        <NewTaskModal key={open.task.id} user={user} company={open.company} task={open.task}
          onClose={() => setOpen(null)} onSaved={onTaskSaved} />
      )}
    </div>
  )
}
