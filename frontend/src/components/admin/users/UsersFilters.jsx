export default function UsersFilters({ filter, onFilterChange, totalCount, filterOptions = [], inactiveCount = 0 }) {
  const items = [
    { key: 'ALL', label: 'All', count: totalCount },
    ...filterOptions,
    ...(inactiveCount > 0 || filter === 'INACTIVE'
      ? [{ key: 'INACTIVE', label: 'Deactivated', count: inactiveCount }]
      : [])
  ]

  return (
    <div className="au-filters au-filters--pills">
      {items.map(item => (
        <button
          key={item.key}
          type="button"
          className={filter === item.key ? 'active' : ''}
          onClick={() => onFilterChange(item.key)}
        >
          <span>{item.label}</span>
          <em>{item.count}</em>
        </button>
      ))}
    </div>
  )
}
