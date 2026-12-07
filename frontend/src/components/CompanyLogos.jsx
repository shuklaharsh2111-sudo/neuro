import { useState } from 'react'
import { CirclePlus, Loader, CircleCheck, TriangleAlert } from 'lucide-react'
import StatCard from './StatCard'
import NewTaskModal from './NewTaskModal'
import { companies, getCompanyStats } from '../data/dashboardData'

function CompanyLogo({ company }) {
  return company.logo ? (
    <img className="company-logo__img" src={company.logo} alt={company.name} />
  ) : (
    <span className="company-logo__badge" style={{ background: company.color }}>
      {company.initials}
    </span>
  )
}

export default function CompanyLogos({ user }) {
  // First company is open by default so the section never looks empty.
  const [selectedId, setSelectedId] = useState(companies[0].id)
  const [showNewTask, setShowNewTask] = useState(false)
  const selected = companies.find((c) => c.id === selectedId)
  const stats = selected ? getCompanyStats(selected.id) : null

  const toggle = (id) => setSelectedId((current) => (current === id ? null : id))

  return (
    <div>
      <div className="company-logos">
        {companies.map((company) => (
          <button
            key={company.id}
            type="button"
            className={`company-logo${selectedId === company.id ? ' company-logo--active' : ''}`}
            onClick={() => toggle(company.id)}
            aria-pressed={selectedId === company.id}
            aria-label={company.name}
            title={company.name}
          >
            <CompanyLogo company={company} />
            <span className="company-logo__name">{company.name}</span>
          </button>
        ))}
      </div>

      {selected && (
        <div className="company-panel">
          <div className="company-panel__head">
            <h3 className="company-panel__title">{selected.name}</h3>
            <span className="company-panel__meta">{stats.total} tasks in total</span>
          </div>
          <div className="stats-grid">
            <StatCard
              label="New"
              value={stats.new}
              icon={CirclePlus}
              onAction={() => setShowNewTask(true)}
              actionLabel="Add new task"
            />
            <StatCard label="Work in Progress" value={stats.inProgress} icon={Loader} />
            <StatCard label="Completed" value={stats.completed} icon={CircleCheck} />
            <StatCard label="Overdue" value={stats.overdue} icon={TriangleAlert} />
          </div>
        </div>
      )}

      {showNewTask && <NewTaskModal user={user} onClose={() => setShowNewTask(false)} />}
    </div>
  )
}
