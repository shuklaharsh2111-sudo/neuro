export default function StatCard({ label, value, icon: Icon, hint, hintTone }) {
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
      {Icon && (
        <div className="stat-card__icon">
          <Icon size={20} />
        </div>
      )}
    </div>
  )
}
