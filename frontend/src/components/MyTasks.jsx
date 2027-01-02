import { useState } from 'react'
import { CirclePlus, Loader, ShieldCheck, Clock, BadgeCheck, XCircle, RotateCcw, Send, Truck, Flag } from 'lucide-react'
import StatCard from './StatCard'
import StageChart from './StageChart'
import StageBars from './StageBars'
import PublishWeek from './PublishWeek'
import PerformanceZone from './PerformanceZone'
import NewTaskModal from './NewTaskModal'
import TaskCards from './TaskCards'
import { canCreateTask } from '../utils/roles'
import { isMine, boxOf } from '../utils/myTasks'
import { getCompanyOverdueTasks, getBrandHealth, HEALTH_META } from '../data/dashboardData'
import '../styles/taskboard.css'

// [label, color, task status in the database]. A stage without a status is not recorded by the app yet.
const GROUPS = [
  { id: 'pipeline', title: 'My Tasks', stages: [['New', '#64748b', 'new'], ['WIP', '#0284c7', 'in_progress'], ['QC', '#7c3aed', 'completed'], ['Pending Approval', '#f97316', 'pending']] },
  { id: 'status', title: 'My Tasks', stages: [['Approved', '#10b981', 'approved'], ['Rejected', '#ef4444', 'rejected'], ['Revision', '#f59e0b', 'revision']] },
  { id: 'publishing', title: 'Published & Finished', stages: [['Published', '#4f46e5', 'published'], ['Vendor Management', '#db2777', 'coordination'], ['Finished', '#0d9488', 'finished']] },
]

// The My Tasks page has its own layout; GROUPS above is what Task Management shows.
const MY_GROUPS = [
  { id: 'pipeline', title: 'Task Pipeline', stages: [['New', '#64748b', 'new'], ['WIP', '#0284c7', 'in_progress'], ['QC', '#7c3aed', 'completed'], ['Vendor Management', '#db2777', 'coordination']] },
  { id: 'status', title: 'Task Status', stages: [['Pending Approval', '#f97316', 'pending'], ['Approved', '#10b981', 'approved'], ['Rejected', '#ef4444', 'rejected'], ['Revision', '#f59e0b', 'revision']] },
  { id: 'finished', title: 'Finished', stages: [['Finished', '#0d9488', 'finished']] },
]

const ICONS = {
  New: CirclePlus, WIP: Loader, QC: ShieldCheck, 'Pending Approval': Clock, Approved: BadgeCheck, Rejected: XCircle,
  Revision: RotateCcw, Published: Send, 'Vendor Management': Truck, Finished: Flag,
}

// Count badges, one array per row: [label, chip style, task status in the database].
const BADGES = [
  [['Total', 'new', 'total'], ['New', 'new', 'new'], ['WIP', 'wip', 'in_progress'], ['QC', 'qc', 'completed'], ['Overdue', 'overdue', 'overdue']],
  [['Approved', 'approved', 'approved'], ['Revision', 'revision', 'revision'], ['Rejected', 'rejected', 'rejected'], ['Pending Approval', 'pending', 'pending']],
]

export default function MyTasks({ user, companies = [], tasks = [], onTaskSaved, columnsOnly = false }) {
  const [open, setOpen] = useState(null)
  const [picking, setPicking] = useState(false)
  const [filter, setFilter] = useState('') // status of the chip last clicked
  // A chip click scrolls to its column (or the red Overdue box) and outlines it.
  const goTo = status => {
    setFilter(status === 'total' ? '' : status)
    document.getElementById(`mt-${status}`)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
  }
  const mark = status => (filter === status ? { outline: '2px solid #4f46e5', outlineOffset: -2 } : undefined)
  const [newFor, setNewFor] = useState(null)
  const mine = tasks.filter(t => isMine(t, user))
  const brandOf = task => companies.find(c => c.id === task.company)
  const overdue = companies.flatMap(c => getCompanyOverdueTasks(mine, c.id))
  const overdueIds = new Set(overdue.map(t => t.id))
  const overdueList = mine.filter(t => overdueIds.has(t.id))
  const groups = columnsOnly ? GROUPS : MY_GROUPS
  // Company health slices: how many brands are healthy, need attention, are at risk or have no tasks.
  const health = Object.entries(HEALTH_META).map(([key, { label, color }]) => (
    { label, color, tasks: companies.filter(c => getBrandHealth(tasks, c.id).key === key) }))
  const count = status => {
    if (status === 'total') return mine.length
    if (status === 'overdue') return overdue.length
    return status ? mine.filter(t => boxOf(t, user) === status).length : 0
  }

  return (
    <div className="tb">
      <header className="tb-head"><h1>My Tasks</h1><span className="muted">{mine.length} tasks</span></header>
      {!columnsOnly && <>
      <section className="tb-card" style={{ display: 'grid', gap: 6, overflowX: 'auto' }}>
        {BADGES.map(row => (
          <div key={row[0][0]} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(110px, 1fr))', gap: 6 }}>
            {row.map(([label, tone, status]) => (
              <button key={label} type="button" className={`tb-chip tb-chip--${tone}`}
                aria-pressed={status === 'total' ? !filter : filter === status}
                onClick={() => goTo(status)}>
                {label} <b>{count(status)}</b>
              </button>
            ))}
          </div>
        ))}
      </section>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: 14 }}>
        <section className="tb-card">
          <h2>TASKS BY STAGE</h2>
          <StageChart stages={groups.flatMap(group => group.stages.map(([label, color, status]) => (
            { label, color, tasks: status ? mine.filter(t => boxOf(t, user) === status) : [] })))} />
        </section>
        <PerformanceZone zoneOnly user={user} companies={companies} tasks={tasks} onTaskSaved={onTaskSaved} />
      </div>
      </>}
      {groups.map(group => {
        const stages = group.stages.map(([label, color, status]) => (
          { label, color, status, tasks: status ? mine.filter(t => boxOf(t, user) === status) : [] }))
        const total = stages.reduce((n, st) => n + st.tasks.length, 0)
        // On Task Management, these groups have a pie chart on the left and their columns on the right.
        const publishing = columnsOnly && group.id === 'publishing'
        const split = publishing || (columnsOnly && group.id === 'status')
        // Published tasks are in the calendar there, so they get no column or slice.
        const shown = publishing ? stages.filter(st => st.label !== 'Published') : stages
        return (
          <div key={group.id} id={!columnsOnly && group.id === 'pipeline' ? 'mt-total' : undefined} className="mt-group">
            <h2>{group.title} <span>{total} tasks</span></h2>
            {!columnsOnly && group.id === 'pipeline' && (
              <section id="mt-overdue" className="tb-card mt-overdue" style={mark('overdue')}>
                <h2>OVERDUE Tasks<b>{overdueList.length}</b></h2>
                <div className="mt-overdue__row">
                  {overdueList.map(task => (
                    <TaskCards key={task.id} tasks={[task]} brand={brandOf(task) || {}} onOpen={setOpen} />
                  ))}
                  {!overdueList.length && <p className="muted">No overdue tasks</p>}
                </div>
              </section>
            )}
            {publishing && <PublishWeek tasks={mine} brandOf={brandOf} onOpen={setOpen} />}
            {columnsOnly && !split && <section className="tb-card"><StageBars stages={stages} /></section>}
            <div className={split ? `mt-split${publishing ? ' mt-split--health' : ''}` : undefined}>
            {split && (publishing
              ? <section className="tb-card mt-health"><h2>COMPANY HEALTH</h2><StageChart stages={health} label="Company health" /></section>
              : <section className="tb-card"><StageChart stages={shown} /></section>)}
            <div className="mt">
              {shown.map(stage => (
                <section key={stage.label} id={columnsOnly ? undefined : `mt-${stage.status}`} className="mt-col"
                  style={{ '--stage': stage.color, ...mark(stage.status) }}>
                  <StatCard label={stage.label} value={stage.tasks.length} icon={ICONS[stage.label]}
                    onAction={stage.label === 'New' && canCreateTask(user) ? () => setPicking(!picking) : undefined}
                    actionLabel="Add new task" />
                  {stage.label === 'New' && picking && (
                    <div className="mt-add">
                      {companies.map(c => (
                        <button key={c.id} type="button" onClick={() => { setNewFor(c); setPicking(false) }}>{c.name}</button>
                      ))}
                    </div>
                  )}
                  <div className="mt-list">
                    {stage.tasks.map(task => {
                      const brand = brandOf(task)
                      return (
                        <TaskCards key={task.id} tasks={[task]} brand={brand || {}} onOpen={setOpen} />
                      )
                    })}
                    {!stage.tasks.length && <p className="muted">No tasks</p>}
                  </div>
                </section>
              ))}
            </div>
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
