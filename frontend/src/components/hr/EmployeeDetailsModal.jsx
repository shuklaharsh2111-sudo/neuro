
import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  X,
  UserRound,
  BriefcaseBusiness,
  FileText,
  Laptop,
  History,
  Clock,
  UserCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import '../../styles/employeeDetailsModal.css'
import { DOCUMENT_TYPES } from '../admin/users/userHelpers'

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

const formatDate = value => {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const fieldLabel = field =>
  field
    .split('.')
    .map(part => part.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, c => c.toUpperCase()))
    .join(' → ')

const displayValue = value => {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
  if (typeof value === 'object') {
    if (value.name) return value.name
    if (value._id) return String(value._id)
    return JSON.stringify(value)
  }
  return String(value)
}

export default function EmployeeDetailsModal({ user, onClose, apiBase = '/api/admin' }) {
  const [history, setHistory] = useState([])
  const [totalEdits, setTotalEdits] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [expanded, setExpanded] = useState({})

  const userId = user?._id || user?.id

  useEffect(() => {
    if (!userId) return

    let cancelled = false

    const loadHistory = async () => {
      setHistoryLoading(true)
      setHistoryError('')

      try {
        const { data } = await axios.get(
          `${apiBase}/users/${userId}/edit-history`,
          { withCredentials: true }
        )

        if (cancelled) return

        setHistory(data.history || [])
        setTotalEdits(data.totalEdits || 0)
      } catch (error) {
        if (cancelled) return

        setHistoryError(
          error.response?.data?.message || 'Could not load edit history.'
        )
      } finally {
        if (!cancelled) setHistoryLoading(false)
      }
    }

    loadHistory()

    return () => {
      cancelled = true
    }
  }, [userId, apiBase])

  if (!user) return null

  const employment = user.employment || {}
  const documents = user.documents || []
  const assets = user.assets || []

  const latestEdit = history[0]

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
            <Field label="Email" value={user.email} />
            <Field label="Designation" value={employment.designation} />
            <Field label="Department" value={employment.department} />
          </Section>

          <Section title="Documents" icon={FileText}>
            <Field
              label="Documents Submitted"
              value={`${documents.filter(doc => doc.url && DOCUMENT_TYPES.includes(doc.category)).length} / ${DOCUMENT_TYPES.length}`}
            />
            {documents.filter(doc => doc.url).map(doc => (
              <Field
                key={doc.category}
                label={doc.category}
                value={`${doc.originalName || doc.name || 'File'} · uploaded by ${doc.uploadedBy || 'Unknown'}${doc.uploadedByRole ? ` (${doc.uploadedByRole})` : ''} · ${formatDate(doc.uploadedAt)}`}
              />
            ))}
          </Section>

          <Section title="Assets & Equipment" icon={Laptop}>
            <Field label="Assets Allotted" value={assets.length} />
          </Section>

          <section className="edm-history-section">
            <div className="edm-history-heading">
              <div>
                <h3><History size={18} />Edit History</h3>
                <p>Employee profile update activity</p>
              </div>

              <span className="edm-history-count">
                {totalEdits} {totalEdits === 1 ? 'Edit' : 'Edits'}
              </span>
            </div>

            {latestEdit && (
              <div className="edm-last-edit">
                <div className="edm-last-edit-icon">
                  <Clock size={18} />
                </div>

                <div>
                  <span>Last edited</span>
                  <strong>{formatDate(latestEdit.editedAt)}</strong>
                  <small>
                    By {latestEdit.editorName || latestEdit.editedBy?.name || 'Unknown user'}
                    {latestEdit.editorRole ? ` · ${latestEdit.editorRole}` : ''}
                  </small>
                </div>
              </div>
            )}

            {historyLoading ? (
              <div className="edm-history-state">
                Loading edit history...
              </div>
            ) : historyError ? (
              <div className="edm-history-state edm-history-error">
                {historyError}
              </div>
            ) : history.length === 0 ? (
              <div className="edm-history-state">
                <History size={22} />
                <strong>No edit history yet</strong>
                <span>Changes made after audit tracking is enabled will appear here.</span>
              </div>
            ) : (
              <div className="edm-history-list">
                {history.map((entry, index) => {
                  const isExpanded = expanded[entry._id]
                  const editor =
                    entry.editorName ||
                    entry.editedBy?.name ||
                    entry.editedBy?.email ||
                    'Unknown user'

                  return (
                    <article className="edm-history-item" key={entry._id}>
                      <div className="edm-history-marker">
                        <History size={15} />
                      </div>

                      <div className="edm-history-card">
                        <button
                          type="button"
                          className="edm-history-toggle"
                          onClick={() =>
                            setExpanded(prev => ({
                              ...prev,
                              [entry._id]: !prev[entry._id],
                            }))
                          }
                        >
                          <div className="edm-history-summary">
                            <strong>
                              {entry.changes?.length || 0} fields updated
                            </strong>
                            <span>{formatDate(entry.editedAt)}</span>
                            <small>
                              <UserCheck size={13} />
                              {editor}
                              {entry.editorRole ? ` · ${entry.editorRole}` : ''}
                            </small>
                          </div>

                          {isExpanded
                            ? <ChevronUp size={18} />
                            : <ChevronDown size={18} />}
                        </button>

                        {isExpanded && (
                          <div className="edm-history-changes">
                            {(entry.changes || []).map((change, changeIndex) => (
                              <div
                                className="edm-history-change"
                                key={`${entry._id}-${changeIndex}`}
                              >
                                <strong>{fieldLabel(change.field)}</strong>

                                {change.sensitive ? (
                                  <span className="edm-sensitive-value">
                                    Sensitive field updated. Values hidden.
                                  </span>
                                ) : (
                                  <div className="edm-change-values">
                                    <span className="edm-old-value">
                                      {displayValue(change.oldValue)}
                                    </span>
                                    <span className="edm-change-arrow">→</span>
                                    <span className="edm-new-value">
                                      {displayValue(change.newValue)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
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