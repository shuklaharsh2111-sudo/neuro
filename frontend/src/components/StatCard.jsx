import { Plus } from 'lucide-react'

export default function StatCard({ label, value, icon: Icon, hint, hintTone, onAction, actionLabel }) {
  return (
    <div className="stat-card">
      <div>
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value">{value}</p>
        {hint && (
          <p className={`stat-card__hint${hintTone ? ` stat-card__hint--${hintTone}` : ''}`}>
            {hint}
          </p>
        )}
      </div>
      {onAction ? (
        <button
          type="button"
          className="stat-card__icon stat-card__plus"
          onClick={onAction}
          aria-label={actionLabel || 'Add'}
          title={actionLabel || 'Add'}
        >
          <Plus size={20} />
        </button>
      ) : (
        Icon && (
          <div className="stat-card__icon">
            <Icon size={20} />
          </div>
        )
      )}
    </div>
  )
}
