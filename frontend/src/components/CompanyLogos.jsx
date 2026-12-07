import { useState } from 'react'
import { CirclePlus, Loader, CircleCheck, TriangleAlert } from 'lucide-react'
import StatCard from './StatCard'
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

export default function CompanyLogos() {
  const [selectedId, setSelectedId] = useState(null)
  const selected = companies.find((c) => c.id === selectedId)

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
          <h3 className="company-panel__title">{selected.name}</h3>
          <div className="stats-grid">
            <StatCard label="New" value={getCompanyStats(selected.id).new} icon={CirclePlus} />
            <StatCard
              label="Work in Progress"
              value={getCompanyStats(selected.id).inProgress}
              icon={Loader}
            />
            <StatCard label="Completed" value={getCompanyStats(selected.id).completed} icon={CircleCheck} />
            <StatCard label="Overdue" value={getCompanyStats(selected.id).overdue} icon={TriangleAlert} />
          </div>
        </div>
      )}
    </div>
  )
}
