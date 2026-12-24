import { Plus } from 'lucide-react'

const when = task => {
  const date = task.dueDate
    ? new Date(`${task.dueDate}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    : ''
  return [date, task.dueTime].filter(Boolean).join(', ')
}

// One column per brand, listing that brand's tasks for the selected stage.
export default function BrandColumns({ companies, tasks, label, onOpen, onAdd }) {
  return (
    <div className="bc">
      {companies.map(company => {
        const list = tasks.filter(t => t.company === company.id)
        return (
          <div key={company.id} className="bc-col" style={{ '--brand': company.color }}>
            <header>
              {company.logo
                ? <img className="bc-logo" src={company.logo} alt="" />
                : <span className="bc-logo">{company.initials}</span>}
              <span className="bc-name"><strong>{company.name}</strong><small>{label} tasks</small></span>
              <b>{list.length}</b>
            </header>
            <div className="bc-list">
              {list.map(task => (
                <button key={task.id} type="button" className="bc-task" onClick={() => onOpen(task, company)}>
                  <span>
                    <strong>{task.title}</strong>
                    <small>{[task.people?.[0]?.name || 'Unassigned', when(task)].filter(Boolean).join(' · ')}</small>
                  </span>
                  <i />
                </button>
              ))}
              {!list.length && <small>No tasks</small>}
            </div>
            {onAdd && (
              <button type="button" className="bc-add" onClick={() => onAdd(company)}>
                <Plus size={14} /> Add task
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
