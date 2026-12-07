import { Plus } from 'lucide-react'


export default function StatCard({ label, value }) {
  return (
    <div className="stat-card stat-card--inline">
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
    </div>
  )
}

