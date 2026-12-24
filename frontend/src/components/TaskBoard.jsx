import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import CompanyLogos from './CompanyLogos'
import NewTaskModal from './NewTaskModal'
import PerformanceZone from './PerformanceZone'
import { getCompanyOverdueTasks } from '../data/dashboardData'
import { canCreateTask } from '../utils/roles'
import '../styles/taskboard.css'

// [id, label, task status in the database]. A null status is a stage the app does not record yet.
const STAGES = [
  ['new', 'New', 'new'], ['wip', 'WIP', 'in_progress'], ['overdue', 'Overdue'], ['qc', 'QC', 'completed'],
  ['pending', 'Pending Approval'], ['approved', 'Approved', 'approved'], ['rejected', 'Rejected'], ['revision', 'Revision'],
]
const END = [['publish', 'Publish'], ['finished', 'Finished']]

export default function TaskBoard({ user, companies = [], tasks = [], onTaskSaved }) {
  const [stage, setStage] = useState('')
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)
  const [newFor, setNewFor] = useState(null)

  const brandIds = new Set(companies.map(c => c.id))
  const mine = tasks.filter(t => brandIds.has(t.company))
  const overdue = companies.flatMap(c => getCompanyOverdueTasks(mine, c.id))
  const inStage = ([id, , status]) => (id === 'overdue' ? overdue : mine.filter(t => status && t.status === status))

  const q = query.trim().toLowerCase()
  const matches = t => (t.title || '').toLowerCase().includes(q)
  const picked = [...STAGES, ...END].find(s => s[0] === stage)
  const inPicked = picked ? new Set(inStage(picked).map(t => t.company)) : null
  const brands = companies.filter(c =>
    (!inPicked || inPicked.has(c.id)) &&
    (!q || c.name.toLowerCase().includes(q) || mine.some(t => t.company === c.id && matches(t))))

  const chip = s => (
    <button key={s[0]} type="button" aria-pressed={stage === s[0]}
      className={`tb-chip tb-chip--${s[0]}`}
      onClick={() => setStage(stage === s[0] ? '' : s[0])}>
      {s[1]} <b>{inStage(s).length}</b>
    </button>
  )

  return (
    <div className="tb">
      <header className="tb-head">
        <h1>Task Management</h1>
        {canCreateTask(user) && (
          <div className="tb-add">
            <button type="button" className="tb-add__btn" onClick={() => setPicking(!picking)}>
              <Plus size={16} /> Add New Task
            </button>
            {picking && (
              <div className="tb-menu">
                <small>Choose a brand</small>
                {companies.map(c => (
                  <button key={c.id} type="button" onClick={() => { setNewFor(c); setPicking(false) }}>{c.name}</button>
                ))}
              </div>
            )}
          </div>
        )}
      </header>

      <section className="tb-card tb-summary">
        <button type="button" className="tb-total" title="Show all brands"
          onClick={() => { setStage(''); setQuery('') }}>
          <span>TOTAL TASK</span><strong>{mine.length}</strong>
        </button>
        <div className="tb-stages">{STAGES.map(chip)}</div>
        <div className="tb-end">{END.map(chip)}</div>
      </section>

      <label className="tb-card tb-search">
        <Search size={16} />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search companies or tasks..." />
      </label>

      <section className="tb-card">
        <h2>ACTIVE BRANDS</h2>
        {brands.length || !companies.length
          ? <CompanyLogos user={user} companies={brands} tasks={mine} onTaskSaved={onTaskSaved} />
          : <p className="muted">No brands match.</p>}
      </section>

      <PerformanceZone user={user} companies={companies} tasks={mine} onTaskSaved={onTaskSaved} />

      {newFor && (
        <NewTaskModal user={user} company={newFor} onClose={() => setNewFor(null)} onSaved={onTaskSaved} />
      )}
    </div>
  )
}
