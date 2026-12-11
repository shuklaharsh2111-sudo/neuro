
import { X, UserRound, BriefcaseBusiness, FileText, Laptop } from 'lucide-react'
import '../../styles/employeeDetailsModal.css'

const Field = ({ label, value }) => (
  <div className="edm-field">
    <span>{label}</span>
    <strong>{value || '—'}</strong>
  </div>
)

const Section = ({ title, icon: Icon, children }) => (
  <section className="edm-section">
    <h3><Icon size={17} />{title}</h3>
    <div className="edm-grid">{children}</div>
  </section>
)

export default function EmployeeDetailsModal({ user, onClose }) {
  if (!user) return null

  const employment = user.employment || {}
  const documents = user.documents || []
  const assets = user.assets || []

  const requiredDocuments = user.requiredDocuments?.length || 0
  const submittedDocuments = documents.length

  return (
    <div className="edm-overlay" onClick={onClose}>
      <div
        className="edm-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Employee details"
        onClick={e => e.stopPropagation()}
      >
        <header className="edm-header">
          <div className="edm-profile">
            <div className="edm-avatar">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} />
              ) : (
                <UserRound size={26} />
              )}
            </div>

            <div>
              <h2>{user.name || 'Employee Details'}</h2>
              <p>{user.employeeId || 'ID not assigned'}</p>
            </div>
          </div>

          <button
            type="button"
            className="edm-close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <div className="edm-content">
          <Section title="Employee Information" icon={BriefcaseBusiness}>
            <Field label="Employee ID" value={user.employeeId} />
            <Field label="Full Name" value={user.name} />
            <Field label="Designation" value={employment.designation} />
            <Field label="Department" value={employment.department} />
          </Section>

          <Section title="Documents" icon={FileText}>
            <Field
              label="Documents Submitted"
              value={`${submittedDocuments} / 14`}
            />
          </Section>

          <Section title="Assets & Equipment" icon={Laptop}>
            <Field
              label="Assets Allotted"
              value={assets.length}
            />
          </Section>
        </div>

        <footer className="edm-footer">
          <button type="button" onClick={onClose}>
            Close Details
          </button>
        </footer>
      </div>
    </div>
  )
}
