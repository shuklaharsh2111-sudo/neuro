import { useEffect, useRef, useState } from 'react'
import { getBrandHealth, getCompanyOverdueTasks } from '../data/dashboardData'
import NewTaskModal from './NewTaskModal'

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

function Logo({ company }) {
  return company.logo
    ? <img className="pz-logo" src={company.logo} alt="" />
    : <span className="pz-logo" style={{ background: company.color }}>{company.initials}</span>
}

export default function PerformanceZone({ user, companies, tasks, onTaskSaved }) {
  const [open, setOpen] = useState(null) // { task, company }
  const [trail, setTrail] = useState(readTrail) // brand id -> { from, to }
  const brands = companies
    .map(company => ({ company, health: getBrandHealth(tasks, company.id) }))
    .map(b => ({ ...b, zone: ZONES.findIndex(z => z.key === b.health.key) }))
    .filter(b => b.zone >= 0)
  const overdue = companies
    .flatMap(company => getCompanyOverdueTasks(tasks, company.id).map(task => ({ task, company })))
    .sort((a, b) => b.task.daysLate - a.task.daysLate)

  // Reload from the backend so profiles move when the data changes.
  const reload = useRef(onTaskSaved)
  useEffect(() => { reload.current = onTaskSaved })
  useEffect(() => {
    const timer = setInterval(() => reload.current?.(), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  // Remember where each brand was, to draw its trail after it changes zone.
  const changed = brands.filter(b => trail[b.company.id]?.to !== b.zone)
  if (changed.length) {
    const next = { ...trail }
    changed.forEach(b => { next[b.company.id] = { from: trail[b.company.id]?.to ?? b.zone, to: b.zone } })
    setTrail(next)
  }
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(trail)) } catch { /* storage unavailable */ }
  }, [trail])

  const rows = brands.map((b, i) => {
    const from = trail[b.company.id]?.from ?? b.zone
    return { ...b, from, y: i * ROW + ROW / 2 }
  })
  const height = Math.max(rows.length * ROW, 200)

  return (
    <div className="pz">
      <div className="pz-col">
        <header className="pz-title">
          <h2>Performance Zone</h2>
          <span className="pz-pill">{rows.length} profiles</span>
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
                  <path key={`${r.company.id}-${r.from}-${r.zone}`} className="pz-trail" stroke={ZONES[r.zone].color}
                    d={`M ${centre(r.from) - 9} ${r.y - 8} Q ${(centre(r.from) + centre(r.zone)) / 2} ${r.y + 10} ${centre(r.zone)} ${r.y}`} />
                ))}
              </svg>
              {rows.map(r => (
                <div key={r.company.id}>
                  {r.from !== r.zone && (
                    <i className="pz-dot" style={{ background: ZONES[r.zone].color, left: `${centre(r.from) - 9}%`, top: r.y - 8 }} />
                  )}
                  <div className="pz-badge" title={r.health.detail}
                    style={{ '--zone': ZONES[r.zone].color, left: `${centre(r.zone)}%`, top: r.y }}>
                    <Logo company={r.company} />
                    <span>
                      <strong>{r.company.name}</strong>
                      <small>{r.from !== r.zone ? `${ZONES[r.from].name} → ${ZONES[r.zone].name}` : ZONES[r.zone].name}</small>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <footer className="pz-foot"><span>Updates automatically from task data.</span><span>Live trail history</span></footer>
        </section>
      </div>

      <div className="pz-col">
        <header className="pz-title"><h2>Overdue</h2></header>
        <section className="pz-overdue">
          <h3>OVERDUE <b>{overdue.length}</b></h3>
          <div className="pz-scroll">
            {overdue.map(({ task, company }) => (
              <button key={task.id} type="button" className="pz-item" onClick={() => setOpen({ task, company })}>
                <Logo company={company} />
                <span>
                  <strong>{company.name} · {task.title}</strong>
                  <small>{task.people?.[0]?.name || 'Unassigned'} · {task.daysLate} {task.daysLate === 1 ? 'day' : 'days'} late</small>
                </span>
              </button>
            ))}
            {!overdue.length && <p className="muted">Nothing overdue.</p>}
          </div>
        </section>
      </div>

      {open && (
        <NewTaskModal key={open.task.id} user={user} company={open.company} task={open.task}
          onClose={() => setOpen(null)} onSaved={onTaskSaved} />
      )}
    </div>
  )
}
