import { Search, Users } from 'lucide-react'
import UserCard from './UserCard'
import { ROLES, getId, roleLabel } from './userHelpers'

export default function UsersList({
  users,
  shown,
  grouped,
  query,
  me,
  onClearFilters,
  onEdit,
  onChangePassword,
  onToggleActive,
  onDelete
}) {
  if (users.length === 0) {
    return (
      <div className="au-empty">
        <Users size={30} />
        <p>No users yet. Press “Add User” to create the first one.</p>
      </div>
    )
  }

  if (shown.length === 0) {
    return (
      <div className="au-empty">
        <Search size={30} />
        <p>
          {query.trim() ? `No users match "${query.trim()}".` : 'No users in this view.'}
        </p>

        <button type="button" className="btn" onClick={onClearFilters}>
          Clear filters
        </button>
      </div>
    )
  }

  const renderCard = u => (
    <UserCard
      key={getId(u)}
      user={u}
      isMe={getId(u) === getId(me)}
      reports={users.filter(x => getId(x.manager) === getId(u))}
      onEdit={onEdit}
      onChangePassword={onChangePassword}
      onToggleActive={onToggleActive}
      onDelete={onDelete}
    />
  )

  if (!grouped) {
    return <div className="au-list">{shown.map(renderCard)}</div>
  }

  const groups = ROLES
    .map(role => ({ role, members: shown.filter(u => u.role === role) }))
    .filter(group => group.members.length)

  return (
    <div className="au-depts">
      {groups.map(group => (
        <section key={group.role} className="au-dept">
          <div className="au-dept-head">
            <h2>{roleLabel(group.role)}</h2>
            <em>
              {group.members.length} {group.members.length === 1 ? 'user' : 'users'}
            </em>
          </div>

          <div className="au-list">{group.members.map(renderCard)}</div>
        </section>
      ))}
    </div>
  )
}
