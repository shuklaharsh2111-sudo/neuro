import { useState } from 'react'
import { getBrandHealth, getCompanyOverdueTasks } from '../data/dashboardData'
import NewTaskModal from './NewTaskModal'

// Brand health decides the zone. Brands with no tasks are not placed.
const ZONES = [
  { key: 'critical', title: 'THREAT ZONE', note: 'Critical / Blocked', color: '#dc2626' },
  { key: 'watch', title: 'WAR ZONE', note: 'Needs attention', color: '#0284c7' },
  { key: 'healthy', title: 'SAFE ZONE', note: 'Healthy / Ready', color: '#059669' },
]

function Logo({ company }) {
  return company.logo
    ? <img className="pz-logo" src={company.logo} alt="" />
    : <span className="pz-logo" style={{ background: company.color }}>{company.initials}</span>
}

export default function PerformanceZone({ user, companies, tasks, onTaskSaved }) {
  const [open, setOpen] = useState(null) // { task, company }
  const brands = companies.map(company => ({ company, health: getBrandHealth(tasks, company.id) }))
  const overdue = companies
    .flatMap(company => getCompanyOverdueTasks(tasks, company.id).map(task => ({ task, company })))
    .sort((a, b) => b.task.daysLate - a.task.daysLate)

  return (
    <div className="pz">
      <section className="tb-card">
        <h2>PERFORMANCE ZONE</h2>
        <div className="pz-zones">
          {ZONES.map(zone => {
            const list = brands.filter(b => b.health.key === zone.key)
            return (
              <div key={zone.key} className="pz-zone" style={{ '--zone': zone.color }}>
                <h3>{zone.title}<b>{list.length}</b></h3>
                <div className="pz-list">
                  {list.map(({ company, health }) => (
                    <div key={company.id} className="pz-badge" title={health.detail}>
                      <Logo company={company} />
                      <span><strong>{company.name}</strong><small>{health.open} open · {health.overdue} overdue</small></span>
                    </div>
                  ))}
                </div>
                <p>{zone.note}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="tb-card pz-overdue">
        <h2>OVERDUE <b>{overdue.length}</b></h2>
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

      {open && (
        <NewTaskModal key={open.task.id} user={user} company={open.company} task={open.task}
          onClose={() => setOpen(null)} onSaved={onTaskSaved} />
      )}
    </div>
  )
}
