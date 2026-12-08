export default function UsersFilters({ filter, onFilterChange, totalCount, counts }) {
  const items = [
    ['ALL', 'All', totalCount],
    ['admin', 'Admin', counts.admin],
    ['hr', 'HR', counts.hr],
    ['user', 'User', counts.user],
    ['INACTIVE', 'Deactivated', counts.INACTIVE]
  ]

  return (
    <div className="au-filters">
      {items.map(([key, label, count]) => (
        <button
          key={key}
          type="button"
          className={filter === key ? 'active' : ''}
          onClick={() => onFilterChange(key)}
        >
          {label} <em>{count}</em>
        </button>
      ))}
    </div>
  )
}
