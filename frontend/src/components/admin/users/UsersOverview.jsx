import { ShieldCheck, Users } from 'lucide-react'
import StatCard from '../../StatCard'

export default function UsersOverview({ stats }) {
  if (!stats) return null

  const cards = [
    {
      label: 'Total Workforce',
      value: stats.users,
      hint: 'Registered accounts',
      icon: Users
    },
    {
      label: 'Admins',
      value: stats.admins,
      hint: 'With full access',
      icon: ShieldCheck
    },
    {
      label: 'Deactivated',
      value: stats.inactive,
      hint: stats.inactive ? 'Cannot sign in' : 'Everyone can sign in',
      hintTone: stats.inactive ? 'bad' : 'good'
    },
    {
      label: 'Total Tasks',
      value: stats.tasks,
      hint: 'Across all users'
    },
    {
      label: 'Overdue',
      value: stats.overdue,
      hint: stats.overdue ? 'Past due date' : 'Nothing overdue',
      hintTone: stats.overdue ? 'bad' : 'good'
    }
  ]

  return (
    <section className="au-overview">
      <h2 className="section-title">Overview</h2>

      <div className="stats-grid">
        {cards.map(card => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>
    </section>
  )
}
