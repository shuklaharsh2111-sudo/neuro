import useWorkforceFilters from '../../../hooks/useWorkforceFilters'
import UsersHeader from './UsersHeader'
import UsersOverview from './UsersOverview'
import UsersToolbar from './UsersToolbar'
import UsersFilters from './UsersFilters'
import UsersList from './UsersList'
import '../../../styles/admin.css'
import '../../../styles/adminusers.css'

// The Workforce page, shared by the Admin, HR and Super Admin panels.
// The panel supplies the data and decides what the signed-in role may do:
//   onAdd / onEdit / onChangePassword are optional - leave one out and its button disappears.
//   afterOverview is an optional section shown right under the overview cards (Super Admin: employee actions).
//   direct = true means deactivate/delete happen at once (Super Admin) instead of filing a request.
export default function WorkforceView({
  users,
  me,
  stats,
  todayAttendance,
  monthlyAttendance,
  loading,
  error,
  notice,
  title,
  subtitle,
  adding = false,
  onAdd,
  onEdit,
  onChangePassword,
  onRequestAction,
  direct = false,
  detailsApiBase,
  afterOverview
}) {
  const { query, setQuery, filter, setFilter, filterOptions, searched, shown, counts, clearFilters } =
    useWorkforceFilters(users)

  return (
    <div className="admin-window au-page">
      <UsersHeader adding={adding} onToggleAdd={onAdd} title={title} subtitle={subtitle} />

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <UsersOverview stats={stats} />
          {afterOverview}
          <UsersToolbar query={query} onQueryChange={setQuery} />

          {users.length > 0 && (
            <UsersFilters
              filter={filter}
              onFilterChange={setFilter}
              totalCount={searched.length}
              filterOptions={filterOptions}
              inactiveCount={counts.INACTIVE}
            />
          )}

          <UsersList
            users={users}
            shown={shown}
            query={query}
            me={me}
            todayAttendance={todayAttendance}
            monthlyAttendance={monthlyAttendance}
            onClearFilters={clearFilters}
            onEdit={onEdit}
            onChangePassword={onChangePassword}
            onRequestAction={onRequestAction}
            canEdit={Boolean(onEdit)}
            canChangePassword={Boolean(onChangePassword)}
            direct={direct}
            detailsApiBase={detailsApiBase}
          />
        </>
      )}
    </div>
  )
}
