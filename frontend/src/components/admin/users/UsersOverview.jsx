import { UserPlus, UserMinus, UserX, ClipboardList, Users } from 'lucide-react'
import StatCard from '../../StatCard'

export default function UsersOverview({ stats, filter, onFilterChange }) {
  if (!stats) return null

  const cards = [
    {
      label: 'Total Workforce',
      filterKey: 'STAT:total',
      value: stats.users,
      icon: Users
    },
    {
      label: 'New Users (Last 30 Days)',
      filterKey: 'STAT:new',
      value: stats.newUsers,
      icon: UserPlus
    },
    {
      label: 'Deactivated (Last 30 Days)',
      filterKey: 'STAT:deactivated',
      value: stats.deactivated,
      icon: UserMinus
    },
    {
      label: 'Deleted (Last 30 Days)',
      filterKey: 'STAT:deleted',
      value: stats.deleted,
      icon: UserX
    },
    {
      label: 'Onboarding Pending',
      filterKey: 'STAT:onboarding',
      value: stats.onboardingPending,
      icon: ClipboardList
    }
  ]

  return (
    <section className="au-overview">
      <h2 className="section-title">Overview</h2>

      <div className="stats-grid">
        {cards.map(card => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            icon={card.icon}
            active={filter === card.filterKey}
            onClick={onFilterChange ? () => onFilterChange(filter === card.filterKey ? 'ALL' : card.filterKey) : undefined}
          />
        ))}
      </div>
    </section>
  )
}
