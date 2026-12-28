import { useState } from 'react'
import TaskCards from './TaskCards'
import NewTaskModal from './NewTaskModal'
import { canCreateTask } from '../utils/roles'

// Finished work (passed by the department manager, if any), waiting for the task's origin (creator or Client Servicing).
export default function QcBox({ user, companies = [], tasks = [], onTaskSaved }) {
  const [openId, setOpenId] = useState('')
  if (!canCreateTask(user)) return null
  const waiting = tasks.filter((t) => (t.departments?.length
    ? t.departments.find((d) => !d.verified)?.managerOk
    : t.status === 'completed' && !t.qc))
  const brandOf = (t) => companies.find((c) => c.id === t.company)
  const open = tasks.find((t) => t.id === openId)

  return (
    <section className="tb-card">
      <h2>QC box ({waiting.length})</h2>
      {waiting.map((task) => (
        <TaskCards key={task.id} tasks={[task]} brand={brandOf(task) || {}} onOpen={() => setOpenId(task.id)} />
      ))}
      {!waiting.length && <p className="muted">Nothing waiting for your approval.</p>}
      {open && (
        <NewTaskModal key={open.id} user={user} task={open} company={brandOf(open)}
          onClose={() => setOpenId('')} onSaved={onTaskSaved} />
      )}
    </section>
  )
}
