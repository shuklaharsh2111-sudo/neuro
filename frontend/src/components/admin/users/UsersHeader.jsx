import { UserPlus, X } from 'lucide-react'

export default function UsersHeader({ adding, onToggleAdd }) {
  return (
    <header className="admin-header">
      <div>
        <h1>Workforce Management</h1>
        <p className="content__date">
          Add people, manage workforce profiles, roles and access.
        </p>
      </div>

      <div className="admin-header__right">
        <button type="button" className="btn btn--primary" onClick={onToggleAdd}>
          {adding
            ? <><X size={16} /> Close</>
            : <><UserPlus size={16} /> Add Workforce</>}
        </button>
      </div>
    </header>
  )
}
