import { useOutletContext } from 'react-router-dom'
import HrPageHeader from '../../components/hr/HrPageHeader'
import HrOverview from '../../components/hr/HrOverview'
import HrAttention from '../../components/hr/HrAttention'
import HrDepartments from '../../components/hr/HrDepartments'

export default function HrDashboard() {
  const { users, loading, error, notice, openAdd, openEdit } = useOutletContext()

  return (
    <div className="admin-window au-page hp-page">
      <HrPageHeader
        title="HR Panel"
        subtitle="Onboarding, probation and documents at a glance."
        onOnboard={openAdd}
      />

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="hp-stack">
          <HrOverview users={users} />
          <HrAttention users={users} onOpen={openEdit} />
          <HrDepartments users={users} />
        </div>
      )}
    </div>
  )
}
