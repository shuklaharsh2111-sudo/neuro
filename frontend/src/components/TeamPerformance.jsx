import { getCompanyOverdueTasks } from '../data/dashboardData'

// One bar graph per team member: how many of their tasks sit in each stage.
const BARS = [
  ['new', 'New', '#64748b'], ['wip', 'WIP', '#0284c7'], ['completed', 'Pending', '#f97316'],
  ['approved', 'Approved', '#059669'], ['revision', 'Revision', '#d97706'], ['rejection', 'Rejected', '#dc2626'],
]

export default function TeamPerformance({ members, tasks, companies, stageOf }) {
  const rows = members.map((member) => {
    const own = tasks.filter((t) => (t.people || []).some((p) => String(p.id) === member.id))
    const counts = BARS.map(([id]) => own.filter((t) => stageOf(t) === id).length)
    const overdue = companies.reduce((n, c) => n + getCompanyOverdueTasks(own, c.id).length, 0)
    const approved = counts[BARS.findIndex(([id]) => id === 'approved')]
    return { member, counts, overdue, total: own.length, rate: own.length ? Math.round((approved / own.length) * 100) : 0 }
  })
  // One scale for everyone, so bar heights can be compared between members.
  const max = Math.max(1, ...rows.flatMap((r) => r.counts))

  return (
    <section className="tp-section">
      <header><h2>Team Performance</h2></header>
      <div className="tp-perf">
        {rows.map(({ member, counts, overdue, total, rate }) => (
          <article key={member.id} className="tp-card tp-graph">
            <h3>{member.name}</h3>
            <p>{total} tasks · {rate}% approved · <span className={overdue ? 'tp-late' : ''}>{overdue} overdue</span></p>
            <ul>
              {BARS.map(([id, label, color], i) => (
                <li key={id}>
                  <b>{counts[i]}</b>
                  <div><i style={{ height: `${(counts[i] / max) * 100}%`, background: color }} /></div>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  )
}
