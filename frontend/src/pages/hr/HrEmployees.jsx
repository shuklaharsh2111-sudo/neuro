import { useOutletContext } from 'react-router-dom'
import HrPageHeader from '../../components/hr/HrPageHeader'
import HrDirectory from '../../components/hr/HrDirectory'

export default function HrEmployees() {
  const { users, loading, error, notice, openAdd, openEdit } = useOutletContext()

  return (
    <div className="admin-window au-page hp-page">
      <HrPageHeader
        title="Employees"
        subtitle="Search the directory and open any employee record."
        onOnboard={openAdd}
      />

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="hp-stack">
          <HrDirectory users={users} onEdit={openEdit} />
        </div>
      )}
    </div>
  )
}
