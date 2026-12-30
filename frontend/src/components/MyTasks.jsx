import { useState } from 'react'
import { Plus } from 'lucide-react'
import StageChart from './StageChart'
import NewTaskModal from './NewTaskModal'
import TaskCards from './TaskCards'
import { canCreateTask } from '../utils/roles'
import { isMine, boxOf } from '../utils/myTasks'
import '../styles/taskboard.css'

// [label, color, task status in the database]. A stage without a status is not recorded by the app yet.
const GROUPS = [
  { title: 'Task Pipeline', stages: [['New', '#64748b', 'new'], ['WIP', '#0284c7', 'in_progress'], ['QC', '#7c3aed', 'completed'], ['Pending Approval', '#f97316', 'pending']] },
  { title: 'Task Status', stages: [['Revision', '#f59e0b', 'revision'], ['Rejected', '#ef4444', 'rejected'], ['Approved', '#10b981', 'approved']] },
  { title: 'Published & Finished', stages: [['Published', '#4f46e5', 'published'], ['Finished', '#0d9488', 'finished']] },
]

export default function MyTasks({ user, companies = [], tasks = [], onTaskSaved }) {
  const [open, setOpen] = useState(null)
  const [picking, setPicking] = useState(false)
  const [newFor, setNewFor] = useState(null)
  const mine = tasks.filter(t => isMine(t, user))
  const brandOf = task => companies.find(c => c.id === task.company)

  return (
    <div className="tb">
      <header className="tb-head"><h1>My Tasks</h1><span className="muted">{mine.length} tasks</span></header>
      {GROUPS.map(group => {
        const stages = group.stages.map(([label, color, status]) => (
          { label, color, tasks: status ? mine.filter(t => boxOf(t, user) === status) : [] }))
        const total = stages.reduce((n, st) => n + st.tasks.length, 0)
        return (
          <div key={group.title} className="mt-group">
            <h2>{group.title} <span>{total} tasks</span></h2>
            <section className="tb-card"><StageChart stages={stages} /></section>
            <div className="tb-card mt">
              {stages.map(stage => (
                <section key={stage.label} className="mt-col" style={{ '--stage': stage.color }}>
                  <h3>{stage.label.toUpperCase()}<b>{stage.tasks.length}</b></h3>
                  <div className="mt-list">
                    {stage.tasks.map(task => {
                      const brand = brandOf(task)
                      return (
                        <TaskCards key={task.id} tasks={[task]} brand={brand || {}} onOpen={setOpen} />
                      )
                    })}
                    {!stage.tasks.length && <p className="muted">No tasks</p>}
                  </div>
                  {stage.label === 'New' && canCreateTask(user) && (
                    <div className="mt-add">
                      <button type="button" onClick={() => setPicking(!picking)}><Plus size={14} /> Add task</button>
                      {picking && companies.map(c => (
                        <button key={c.id} type="button" onClick={() => { setNewFor(c); setPicking(false) }}>{c.name}</button>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </div>
        )
      })}

      {newFor && (
        <NewTaskModal user={user} company={newFor} onClose={() => setNewFor(null)} onSaved={onTaskSaved} />
      )}
      {open && (
        <NewTaskModal key={open.id} user={user} company={brandOf(open)} task={open}
          onClose={() => setOpen(null)} onSaved={onTaskSaved} />
      )}
    </div>
  )
}
