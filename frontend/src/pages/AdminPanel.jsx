import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import useAdminUsers from '../hooks/useAdminUsers'
import UserModal from '../components/UserModal'
import UsersHeader from '../components/admin/users/UsersHeader'
import UsersOverview from '../components/admin/users/UsersOverview'
import UsersToolbar from '../components/admin/users/UsersToolbar'
import UsersList from '../components/admin/users/UsersList'
import ChangePasswordModal from '../components/admin/users/ChangePasswordModal'
import AssignMembersModal from '../components/admin/users/AssignMembersModal'
import ActionRequestModal from '../components/ActionRequestModal'
import '../styles/admin.css'
import '../styles/adminusers.css'
export default function AdminPanel() {
  const outletContext = useOutletContext() || {}
  const me = outletContext.me || JSON.parse(localStorage.getItem('user') || 'null')
  const {
    users, stats, todayAttendance, monthlyAttendance,
    loading, error, notice, setError, setNotice, clearNotes,
    query, setQuery, filter, setFilter, filterOptions, searched, shown, counts, clearFilters,
    onSaved, requestAction, load,
  } = useAdminUsers()
  const [adding, setAdding] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [pwTarget, setPwTarget] = useState(null)
  const [teamTarget, setTeamTarget] = useState(null)
  const [actionTarget, setActionTarget] = useState(null) // { user, action }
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
          <UsersOverview stats={stats} filter={filter} onFilterChange={setFilter} />
          <UsersToolbar
            query={query}
            onQueryChange={setQuery}
          />
          <UsersList
            users={users}
            shown={shown}
            query={query}
            me={me}
            todayAttendance={todayAttendance}
            monthlyAttendance={monthlyAttendance}
            onClearFilters={clearFilters}
            onEdit={setEditUser}
            onAssignMembers={u => {
              clearNotes()
              setTeamTarget(u)
            }}
            onChangePassword={u => {
              setPwTarget(u)
              clearNotes()
            }}
            onRequestAction={(user, action) => {
              clearNotes()
              setActionTarget({ user, action })
            }}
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
      {teamTarget && (
        <AssignMembersModal
          manager={teamTarget}
          users={users}
          onClose={() => setTeamTarget(null)}
          onSaved={async () => {
            await load()
            setNotice(`Members for ${teamTarget.name} were updated.`)
            setTeamTarget(null)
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
      {actionTarget && (
        <ActionRequestModal
          user={actionTarget.user}
          action={actionTarget.action}
          onClose={() => setActionTarget(null)}
          onSubmit={reason => requestAction(actionTarget.user, actionTarget.action, reason)}
        />
      )}
    </div>
  )
}
