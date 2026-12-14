import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import WorkforceView from '../../components/admin/users/WorkforceView'
import ActionRequestModal from '../../components/ActionRequestModal'
import useWorkforceExtras from '../../hooks/useWorkforceExtras'

// HR's Workforce page: the same view the Admin panel has. HR can add and edit people and ask the
// Super Admin to deactivate or delete them, but cannot change passwords.
export default function HrEmployees() {
  const { me, users, loading, error, notice, openAdd, openEdit, requestAccountAction } = useOutletContext()
  const [actionTarget, setActionTarget] = useState(null) // { user, action }

  const { stats, todayAttendance, monthlyAttendance } = useWorkforceExtras({
    statsUrl: '/api/hr/stats',
    attendanceBase: '/api/hr/attendance',
    refreshKey: users
  })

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
        subtitle="Add people, manage employee profiles and request account changes."
        onAdd={openAdd}
        onEdit={openEdit}
        onRequestAction={(user, action) => setActionTarget({ user, action })}
        detailsApiBase="/api/hr"
      />

      {actionTarget && (
        <ActionRequestModal
          user={actionTarget.user}
          action={actionTarget.action}
          onClose={() => setActionTarget(null)}
          onSubmit={reason => requestAccountAction(actionTarget.user, actionTarget.action, reason)}
        />
      )}
    </>
  )
}
