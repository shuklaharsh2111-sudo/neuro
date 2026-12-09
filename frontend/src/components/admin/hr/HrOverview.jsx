import { BriefcaseBusiness, FileCheck2, LogOut, Timer, UserPlus } from 'lucide-react'
import StatCard from '../../StatCard'
import { DAY, daysUntil, isActiveEmployee, toDate } from './hrHelpers'

export default function HrOverview({ users }) {
  const active = users.filter(isActiveEmployee)

  const onProbation = active.filter(u => u.employment?.status === 'Probation').length
  const onNotice = users.filter(u => u.employment?.status === 'Notice Period').length
  const docsPending = active.filter(
    u => (u.verification?.status || 'Pending') !== 'Verified'
  ).length
  const newJoiners = active.filter(u => {
    const joined = toDate(u.employment?.joiningDate)
    return joined && Date.now() - joined.getTime() <= 30 * DAY && daysUntil(joined) <= 0
  }).length

  const cards = [
    {
      label: 'Active Workforce',
      value: active.length,
      hint: `${users.length} total accounts`,
      icon: BriefcaseBusiness
    },
    {
      label: 'New Workforce',
      value: newJoiners,
      hint: 'In the last 30 days',
      icon: UserPlus
    },
    {
      label: 'On Probation',
      value: onProbation,
      hint: onProbation ? 'Review before end date' : 'No one on probation',
      icon: Timer
    },
    {
      label: 'Documents Pending',
      value: docsPending,
      hint: docsPending ? 'Not verified yet' : 'All verified',
      hintTone: docsPending ? 'bad' : 'good',
      icon: FileCheck2
    },
    {
      label: 'Notice Period',
      value: onNotice,
      hint: onNotice ? 'Serving notice' : 'Nobody leaving',
      icon: LogOut
    }
  ]

  return (
    <section>
      <h2 className="section-title">Overview</h2>

      <div className="stats-grid">
        {cards.map(card => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>
    </section>
  )
}
