import { Plus } from 'lucide-react'
import TaskCards from './TaskCards'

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
              <TaskCards tasks={list} brand={company} onOpen={task => onOpen(task, company)} />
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
