import { Plus } from 'lucide-react'

export default function StatCard({ label, value, icon: Icon, hint, hintTone, onAction, actionLabel, onClick, active }) {
  const clickable = typeof onClick === 'function'
  return (
    <div
      className={`stat-card${clickable ? ' stat-card--clickable' : ''}${active ? ' is-active' : ''}`}
      {...(clickable
        ? {
            role: 'button',
            tabIndex: 0,
            'aria-pressed': Boolean(active),
            title: active ? 'Click to show everyone again' : 'Click to filter the table',
            onClick,
            onKeyDown: e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick()
              }
            }
          }
        : {})}
    >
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
