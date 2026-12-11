import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import useAdminUsers from '../hooks/useAdminUsers'
import UserModal from '../components/UserModal'
import UsersHeader from '../components/admin/users/UsersHeader'
import UsersOverview from '../components/admin/users/UsersOverview'
import UsersToolbar from '../components/admin/users/UsersToolbar'
import UsersFilters from '../components/admin/users/UsersFilters'
import UsersList from '../components/admin/users/UsersList'
import ChangePasswordModal from '../components/admin/users/ChangePasswordModal'
import DeleteUserModal from '../components/admin/users/DeleteUserModal'
import '../styles/admin.css'
import '../styles/adminusers.css'
import EmployeeActionRequests from '../components/admin/users/EmployeeActionRequests'

export default function AdminPanel() {
  const outletContext = useOutletContext() || {}
  const me = outletContext.me || JSON.parse(localStorage.getItem('user') || 'null')

  const {
    users, stats, todayAttendance, monthlyAttendance,
    loading, error, notice, setError, setNotice, clearNotes,
    query, setQuery, filter, setFilter, filterOptions, searched, shown, counts, clearFilters,
    onSaved, toggleActive, onDeleted, load,
  } = useAdminUsers()

  const [adding, setAdding] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [pwTarget, setPwTarget] = useState(null)
  const [delTarget, setDelTarget] = useState(null)

  return (
    <div className="admin-window au-page">
      <UsersHeader
        adding={adding}
        onToggleAdd={() => {
          setAdding(a => !a)
          clearNotes()
        }}
      />

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <UsersOverview stats={stats} />
          <EmployeeActionRequests onReviewed={load} />
          <UsersToolbar
            query={query}
            onQueryChange={setQuery}
          />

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
            onEdit={setEditUser}
            onChangePassword={u => {
              setPwTarget(u)
              clearNotes()
            }}
            onToggleActive={toggleActive}
            onDelete={setDelTarget}
          />
        </>
      )}

      {editUser && (
        <UserModal
          key={editUser.id}
          user={editUser}
          users={users}
          me={me}
          mode="admin"
          onClose={() => setEditUser(null)}
          onSaved={async saved => {
            setEditUser(null)
            await onSaved(saved, true)
          }}
        />
      )}

      {adding && (
        <UserModal
          key="new"
          user={null}
          users={users}
          me={me}
          mode="admin"
          onClose={() => setAdding(false)}
          onSaved={async saved => {
            setAdding(false)
            await onSaved(saved, false)
          }}
        />
      )}

      {pwTarget && (
        <ChangePasswordModal
          user={pwTarget}
          onClose={() => setPwTarget(null)}
          onChanged={message => {
            setPwTarget(null)
            setNotice(message)
          }}
        />
      )}

      {delTarget && (
        <DeleteUserModal
          user={delTarget}
          onClose={() => setDelTarget(null)}
          onError={setError}
          onDeleted={async user => {
            setDelTarget(null)
            await onDeleted(user)
          }}
        />
      )}
    </div>
  )
}
