import { Bars, Donut, Empty, Legend, Rows } from './DashCharts'
import '../styles/dashboard-glass.css'
import '../styles/dashinsights.css'

const STATUSES = [
  { key: 'new', label: 'New', color: '#8b6fe0' },
  { key: 'in_progress', label: 'In progress', color: '#2f8fe0' },
  { key: 'completed', label: 'In QC', color: '#e5487a' },
  { key: 'approved', label: 'Approved', color: '#12a594' },
]
const dayKey = (date) => date.toLocaleDateString('en-CA') // local YYYY-MM-DD

export default function DashInsights({ tasks, brands }) {
  const today = dayKey(new Date())
  const open = tasks.filter((t) => t.status !== 'approved' && t.status !== 'completed')
  const due = (t) => String(t.dueDate || '').slice(0, 10)

  const slices = STATUSES.map((s) => ({ ...s, value: tasks.filter((t) => t.status === s.key).length }))
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() + i)
    return {
      label: i ? date.toLocaleDateString('en-IN', { weekday: 'short' }) : 'Today',
      due: open.filter((t) => due(t) === dayKey(date)).length,
    }
  })
  const byBrand = brands
    .map((b) => ({ label: b.name, open: open.filter((t) => t.company === String(b.id || b._id)).length }))
    .filter((r) => r.open)
    .sort((a, b) => b.open - a.open)
    .slice(0, 5)

  const stats = [
    ['Overdue', open.filter((t) => due(t) && due(t) < today).length, '#e5487a'],
    ['Due today', week[0].due, '#8b6fe0'],
    ['Due this week', week.reduce((sum, d) => sum + d.due, 0), '#2f8fe0'],
    ['Approved', slices[3].value, '#12a594'],
  ]

  return (
    <section className="di" aria-label="My task insights">
      <div className="di-stats">
        {stats.map(([label, value, color]) => (
          <div className="di-card di-stat" key={label} style={{ '--tone': color }}>
            <strong>{value}</strong><span>{label}</span>
          </div>
        ))}
      </div>
      <div className="di-charts">
        <article className="di-card">
          <h2>My task status</h2>
          <div className="di-donut">
            <Donut slices={slices} center={tasks.length} sub="tasks" />
            <Legend items={slices} />
          </div>
        </article>
        <article className="di-card">
          <h2>Due in the next 7 days</h2>
          <Bars groups={week} parts={[{ key: 'due', color: '#2f8fe0' }]} />
        </article>
        <article className="di-card">
          <h2>Open tasks by brand</h2>
          {byBrand.length ? <Rows rows={byBrand} parts={[{ key: 'open', color: '#8b6fe0' }]} /> : <Empty text="No open brand tasks." />}
        </article>
      </div>
    </section>
  )
}
