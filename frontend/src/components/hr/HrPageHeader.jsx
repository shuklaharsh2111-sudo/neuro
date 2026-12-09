import { UserPlus } from 'lucide-react'

export default function HrPageHeader({ title, subtitle, onOnboard }) {
  return (
    <header className="admin-header">
      <div>
        <h1>{title}</h1>
        <p className="content__date">{subtitle}</p>
      </div>

      <div className="admin-header__right">
        <button type="button" className="btn btn--primary" onClick={onOnboard}>
          <UserPlus size={16} /> Onboard Workforce
        </button>
      </div>
    </header>
  )
}
