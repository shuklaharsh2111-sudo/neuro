import { UserPlus, UserMinus, UserX, ClipboardList, Users } from 'lucide-react'
import StatCard from '../../StatCard'

export default function UsersOverview({ stats }) {
  if (!stats) return null

  const cards = [
    {
      label: 'Total Workforce',
      value: stats.users,
      icon: Users
    },
    {
      label: 'New Users (Last 30 Days)',
      value: stats.newUsers,
      icon: UserPlus
    },
    {
      label: 'Deactivated (Last 30 Days)',
      value: stats.deactivated,
      icon: UserMinus
    },
    {
      label: 'Deleted (Last 30 Days)',
      value: stats.deleted,
      icon: UserX
    },
    {
      label: 'Onboarding Pending',
      value: stats.onboardingPending,
      icon: ClipboardList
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
