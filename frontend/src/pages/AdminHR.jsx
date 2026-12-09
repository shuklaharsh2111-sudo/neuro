import { useState } from 'react'
import { UserPlus, X } from 'lucide-react'
import useAdminUsers from '../hooks/useAdminUsers'
import UserModal from '../components/UserModal'
import HrOverview from '../components/admin/hr/HrOverview'
import HrAttention from '../components/admin/hr/HrAttention'
import HrDepartments from '../components/admin/hr/HrDepartments'
import HrDirectory from '../components/admin/hr/HrDirectory'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/adminhr.css'

export default function AdminHR() {
  const { users, loading, error, notice, clearNotes, onSaved } = useAdminUsers()

  const [adding, setAdding] = useState(false)
  const [editUser, setEditUser] = useState(null)

  return (
    <div className="admin-window au-page hp-page">
      <header className="admin-header">
        <div>
          <h1>HR Panel</h1>
          <p className="content__date">
            Onboarding, probation, documents and the workforce directory in one place.
          </p>
        </div>

        <div className="admin-header__right">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setAdding(a => !a)
              clearNotes()
            }}
          >
            {adding
              ? <><X size={16} /> Close</>
              : <><UserPlus size={16} /> Onboard Workforce</>}
          </button>
        </div>
      </header>

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="hp-stack">
          <HrOverview users={users} />
          <HrAttention users={users} onOpen={setEditUser} />
          <HrDepartments users={users} />
          <HrDirectory users={users} onEdit={setEditUser} />
        </div>
      )}

      {editUser && (
        <UserModal
          user={editUser}
          users={users}
          onClose={() => setEditUser(null)}
          onSaved={async saved => {
            setEditUser(null)
            await onSaved(saved, true)
          }}
        />
      )}

      {adding && (
        <UserModal
          user={null}
          users={users}
          onClose={() => setAdding(false)}
          onSaved={async saved => {
            setAdding(false)
            await onSaved(saved, false)
          }}
        />
      )}
    </div>
  )
}
