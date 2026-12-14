import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import WorkforceView from '../components/admin/users/WorkforceView'
import ActionRequestModal from '../components/ActionRequestModal'
import EmployeeActionRequests from '../components/superadmin/EmployeeActionRequests'
import useWorkforceExtras from '../hooks/useWorkforceExtras'
import { errMsg, getId } from '../components/admin/users/userHelpers'

const opts = { withCredentials: true }

// Super Admin's Workforce page: the same view as the Admin panel. Records are read-only here,
// but the Super Admin can deactivate, reactivate or delete an account straight away.
export default function SuperAdminWorkforce({ me, onChanged }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [actionTarget, setActionTarget] = useState(null) // { user, action }

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/superadmin/users', opts)
      setUsers(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      setError(errMsg(err, 'Could not load employees. Is the server running?'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(load, 0)
    return () => clearTimeout(timer)
  }, [load])

  const { stats, todayAttendance, monthlyAttendance } = useWorkforceExtras({
    statsUrl: '/api/superadmin/stats',
    attendanceBase: '/api/superadmin/attendance',
    refreshKey: users
  })

  // Resolves to '' on success, or an error message for the dialog to show.
  const applyAction = async reason => {
    const { user, action } = actionTarget
    setNotice('')
    try {
      await axios.post(`/api/superadmin/users/${getId(user)}/action`, { action, reason }, opts)
      const verb = action === 'delete' ? 'deleted' : action === 'reactivate' ? 'reactivated' : 'deactivated'
      setNotice(`${user.name} was ${verb}.`)
      await load()
      onChanged?.()
      return ''
    } catch (err) {
      return errMsg(err, 'Could not update the account')
    }
  }

  return (
    <>
      <WorkforceView
        users={users}
        me={me}
        stats={stats}
        todayAttendance={todayAttendance}
        monthlyAttendance={monthlyAttendance}
        loading={loading}
        error={error}
        notice={notice}
        subtitle="Every employee record. Deactivate, reactivate or delete accounts straight away."
        onRequestAction={(user, action) => setActionTarget({ user, action })}
        direct
        detailsApiBase="/api/superadmin"
        afterOverview={
          <section className="au-overview">
            <h2 className="section-title">Employee Actions</h2>
            <p className="content__date" style={{ margin: '0 0 12px' }}>
              HR requests to deactivate, reactivate or delete an employee. Nothing changes until you approve it.
            </p>
            <EmployeeActionRequests
              onReviewed={() => {
                load()
                onChanged?.()
              }}
            />
          </section>
        }
      />

      {actionTarget && (
        <ActionRequestModal
          direct
          user={actionTarget.user}
          action={actionTarget.action}
          onClose={() => setActionTarget(null)}
          onSubmit={applyAction}
        />
      )}
    </>
  )
}
