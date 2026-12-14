import { UserPlus, X } from 'lucide-react'

// `onToggleAdd` is optional: panels that cannot add people (Super Admin) leave the button out.
export default function UsersHeader({
  adding,
  onToggleAdd,
  title = 'Workforce Management',
  subtitle = 'Add people, manage employee profiles, roles and access.'
}) {
  return (
    <header className="admin-header">
      <div>
        <h1>{title}</h1>
        <p className="content__date">{subtitle}</p>
      </div>

      {onToggleAdd && (
        <div className="admin-header__right">
          <button type="button" className="btn btn--primary" onClick={onToggleAdd}>
            {adding
              ? <><X size={16} /> Close</>
              : <><UserPlus size={16} /> Add User</>}
          </button>
        </div>
      )}
    </header>
  )
}
