import { useOutletContext } from 'react-router-dom'
import WorkforcePerformance from '../../components/hr/WorkforcePerformance'

export default function HrWorkforcePerformance() {
  const { users, loading } = useOutletContext()

  if (loading) return <p className="muted">Loading employees…</p>

  return <WorkforcePerformance users={users || []} />
}