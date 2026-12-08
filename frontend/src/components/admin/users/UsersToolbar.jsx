import { Search, X } from 'lucide-react'

export default function UsersToolbar({ query, onQueryChange }) {
  return (
    <div className="au-toolbar au-toolbar--wide">
      <div className="au-search au-search--wide">
        <Search size={16} className="au-search-icon" aria-hidden="true" />

        <input
          type="search"
          value={query}
          onChange={e => onQueryChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape') onQueryChange('')
          }}
          placeholder="Search by name or email"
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
    </div>
  )
}
