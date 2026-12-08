import { Search, X } from 'lucide-react'

export default function UsersToolbar({ query, onQueryChange, shownCount, totalCount }) {
  return (
    <div className="au-toolbar">
      <div className="au-search">
        <Search size={16} className="au-search-icon" aria-hidden="true" />

        <input
          type="search"
          value={query}
          onChange={e => onQueryChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape') onQueryChange('')
          }}
          placeholder="Search name, email, employee ID, department..."
          aria-label="Search users"
          autoComplete="off"
        />

        {query && (
          <button
            type="button"
            className="au-search-clear"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
          >
            <X size={14} />
          </button>
        )}
      </div>

      <span className="au-search-count" aria-live="polite">
        {query.trim() ? `${shownCount} of ${totalCount}` : totalCount}
        {' '}
        {totalCount === 1 ? 'user' : 'users'}
      </span>
    </div>
  )
}
