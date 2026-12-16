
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
  User,
  MapPin,
  Wallet,
  ShieldCheck,
  Brain,
  ClipboardList,
  Building2,
  Phone,
} from 'lucide-react'
import '../../styles/employeeDetailsModal.css'
import { DOCUMENT_TYPES } from '../admin/users/userHelpers'

const Field = ({ label, value }) => (
  <div className="edm-field">
    <span>{label}</span>
    <strong>{value === null || value === undefined || value === '' ? '—' : value}</strong>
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

const formatAmount = value => {
  if (value === null || value === undefined || value === '') return '—'
  const amount = Number(value)
  if (!Number.isFinite(amount)) return value

  return amount.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  })
}

const displayValue = value => {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'

  if (Array.isArray(value)) {
    return value.length ? value.map(displayValue).join(', ') : '—'
  }

  if (typeof value === 'object') {
    if (value.name) return value.name
    if (value.email) return value.email
    if (value._id) return String(value._id)
    return JSON.stringify(value)
  }

  return String(value)
}

const maskValue = value => {
  if (!value) return '—'
  const stringValue = String(value)
  if (stringValue.length <= 4) return '••••'
  return `${'•'.repeat(Math.min(stringValue.length - 4, 8))}${stringValue.slice(-4)}`
}

const fieldLabel = field =>
  field
    .split('.')
    .map(part =>
      part
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/^\w/, c => c.toUpperCase())
    )
    .join(' → ')

const AddressFields = ({ address }) => {
  const data = address || {}

  return (
    <>
      <Field label="Flat / Room No." value={data.flatRoomNo} />
      <Field label="Building Name" value={data.buildingName} />
      <Field label="Street" value={data.street} />
      <Field label="Area" value={data.area} />
      <Field label="Landmark" value={data.landmark} />
      <Field label="City" value={data.city} />
      <Field label="State" value={data.state} />
      <Field label="PIN Code" value={data.pincode} />
      <Field label="Country" value={data.country} />
    </>
  )
}

export default function EmployeeDetailsModal({
  user,
  onClose,
  apiBase = '/api/admin',
}) {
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

  const personal = user.personal || {}
  const employment = user.employment || {}
  const responsibilities = user.responsibilities || {}
  const payroll = user.payroll || {}
  const statutory = user.statutory || {}
  const verification = user.verification || {}
  const systemAccess = user.systemAccess || {}
  const hrNotes = user.hrNotes || {}

  const documents = user.documents || []
  const assets = user.assets || []

  const currentAddress = personal.currentAddressDetails || {}
  const permanentAddress = personal.permanentAddressDetails || {}
  const emergencyContact = personal.emergencyContact || {}
  const aiAccess = responsibilities.aiAccess || {}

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
            <Field label="Official Email" value={user.email} />
            <Field label="Role" value={user.role} />
            <Field label="Account Status" value={user.accountStatus} />
            <Field label="Active Account" value={user.isActive} />
            <Field label="Created At" value={formatDate(user.createdAt)} />
            <Field label="Last Updated" value={formatDate(user.updatedAt)} />
          </Section>

          <Section title="Personal Information" icon={User}>
            <Field label="Date of Birth" value={formatDate(personal.dob)} />
            <Field label="Gender" value={personal.gender} />
            <Field label="Personal Mobile" value={personal.mobile} />
            <Field label="Personal Email" value={personal.personalEmail} />
            <Field label="Blood Group" value={personal.bloodGroup} />
          </Section>

          <Section title="Current Address" icon={MapPin}>
            <AddressFields address={currentAddress} />
            <Field label="Saved Address" value={personal.currentAddress} />
          </Section>

          <Section title="Permanent Address" icon={MapPin}>
            <AddressFields address={permanentAddress} />
            <Field label="Saved Address" value={personal.permanentAddress} />
          </Section>

          <Section title="Emergency Contact" icon={Phone}>
            <Field label="Contact Name" value={emergencyContact.name} />
            <Field label="Relationship" value={emergencyContact.relationship} />
            <Field label="Mobile Number" value={emergencyContact.mobile} />
          </Section>

          <Section title="Employment Details" icon={Building2}>
            <Field label="Employment Type" value={employment.type} />
            <Field label="Department" value={employment.department} />
            <Field label="Designation" value={employment.designation} />
            <Field label="Previous Designation" value={employment.previousDesignation} />
            <Field label="Joining Date" value={formatDate(employment.joiningDate)} />
            <Field label="Employment Status" value={employment.status} />
            <Field label="Probation Period (Months)" value={employment.probationPeriod} />
            <Field label="Probation End Date" value={formatDate(employment.probationEndDate)} />
            <Field label="Reporting Manager" value={displayValue(employment.reportingManager)} />
            <Field label="Functional Manager" value={displayValue(employment.functionalManager)} />
            <Field label="Work Location" value={employment.workLocation} />
            <Field label="Manager" value={displayValue(user.manager)} />
          </Section>

          <Section title="Responsibilities & Skills" icon={ClipboardList}>
            <Field label="Primary Role" value={responsibilities.primaryRole} />
            <Field label="Key Responsibilities" value={responsibilities.keyResponsibilities} />
            <Field label="Department Responsibilities" value={responsibilities.departmentResponsibilities} />
            <Field label="Skills" value={responsibilities.skills} />
            <Field label="KPIs" value={responsibilities.kpis} />
            <Field label="Software & Tools" value={responsibilities.softwareTools} />
            <Field label="Assigned Brands" value={responsibilities.assignedBrands} />
          </Section>

          <Section title="AI Access" icon={Brain}>
            <Field label="AI Name" value={aiAccess.aiName} />
            <Field label="Purpose" value={aiAccess.purpose} />
          </Section>

          <Section title="Salary & Payroll" icon={Wallet}>
            <Field label="Salary Type" value={payroll.salaryType} />
            <Field label="Gross Salary" value={formatAmount(payroll.grossSalary)} />
            <Field label="Basic Salary" value={formatAmount(payroll.basicSalary)} />
            <Field label="HRA" value={formatAmount(payroll.hra)} />
            <Field label="Other Allowances" value={formatAmount(payroll.otherAllowances)} />
            <Field label="Professional Tax" value={formatAmount(payroll.professionalTax)} />
            <Field label="Net Salary" value={formatAmount(payroll.netSalary)} />
            <Field label="Salary Revision Date" value={formatDate(payroll.salaryRevisionDate)} />
            <Field label="Next Appraisal Date" value={formatDate(payroll.nextAppraisalDate)} />
            <Field label="Incentive Structure" value={payroll.incentiveStructure} />
          </Section>

          <Section title="Statutory & Bank Details" icon={ShieldCheck}>
            <Field label="PAN" value={maskValue(statutory.pan)} />
            <Field label="Aadhaar Reference" value={maskValue(statutory.aadhaarReference)} />
            <Field label="Bank Account Holder" value={statutory.bankAccountHolderName} />
            <Field label="Bank Name" value={statutory.bankName} />
            <Field label="Account Number" value={maskValue(statutory.bankAccountNumber)} />
            <Field label="IFSC" value={statutory.ifsc} />
            <Field label="Branch Name" value={statutory.branchName} />
            <Field
              label="Bank Proof"
              value={
                statutory.bankProof?.url ? (
                  <a href={statutory.bankProof.url} target="_blank" rel="noreferrer">
                    View Bank Proof
                  </a>
                ) : '—'
              }
            />
          </Section>

          <Section title="Documents" icon={FileText}>
            <Field
              label="Documents Submitted"
              value={`${documents.filter(doc => doc.url && DOCUMENT_TYPES.includes(doc.category)).length} / ${DOCUMENT_TYPES.length}`}
            />

            {documents.length === 0 ? (
              <Field label="Uploaded Documents" value="No documents uploaded" />
            ) : (
              documents.map((doc, index) => (
                <Field
                  key={doc._id || `${doc.category}-${index}`}
                  label={`${doc.category || 'Other'} ${documents.filter(item => item.category === doc.category).length > 1 ? `(${documents.filter(item => item.category === doc.category).indexOf(doc) + 1})` : ''}`}
                  value={
                    doc.url ? (
                      <a href={doc.url} target="_blank" rel="noreferrer">
                        {doc.originalName || doc.name || 'View Document'}
                      </a>
                    ) : (
                      doc.originalName || doc.name || '—'
                    )
                  }
                />
              ))
            )}
          </Section>

          <Section title="Verification Details" icon={ShieldCheck}>
            <Field label="Verification Status" value={verification.status} />
            <Field label="Verified By" value={displayValue(verification.verifiedBy)} />
            <Field label="Verification Date" value={formatDate(verification.verificationDate)} />
            <Field label="Signed HR Manual" value={verification.signedHRManual} />
          </Section>

          <Section title="Assets & Equipment" icon={Laptop}>
            <Field label="Total Assets Allotted" value={assets.length} />

            {assets.length === 0 ? (
              <Field label="Assets" value="No assets allotted" />
            ) : (
              assets.map((asset, index) => (
                <div className="edm-asset-group" key={asset._id || index}>
                  <Field label={`Asset ${index + 1}`} value={asset.asset || asset.assetType} />
                  <Field label="Asset Type" value={asset.assetType} />
                  <Field label="Brand" value={asset.brand} />
                  <Field label="Model" value={asset.model} />
                  <Field label="Serial Number" value={asset.serialNumber} />
                  <Field label="Asset ID" value={asset.assetId} />
                  <Field label="Issue Date" value={formatDate(asset.issueDate)} />
                  <Field label="Return Date" value={formatDate(asset.returnDate)} />
                  <Field label="Condition" value={asset.condition} />
                  <Field label="Ownership Type" value={asset.ownershipType} />
                  <Field label="CTC Amount" value={formatAmount(asset.ctcAmount)} />
                  <Field label="Basic Rent" value={formatAmount(asset.basicRent)} />
                  <Field label="GST Amount" value={formatAmount(asset.gstAmount)} />
                  <Field label="Total Rent" value={formatAmount(asset.totalRent)} />
                  <Field
                    label="Condition Image"
                    value={
                      asset.conditionImage ? (
                        <a href={asset.conditionImage} target="_blank" rel="noreferrer">
                          View Image
                        </a>
                      ) : '—'
                    }
                  />
                </div>
              ))
            )}
          </Section>

          <Section title="System Access" icon={Laptop}>
            <Field label="Official System Email" value={systemAccess.officialEmail} />
            <Field label="Social Accounts" value={systemAccess.socialAccounts} />
          </Section>

          <Section title="HR Notes & Recruitment" icon={FileText}>
            <Field label="Recruitment Source" value={hrNotes.recruitmentSource} />
            <Field label="Interviewer" value={displayValue(hrNotes.interviewer)} />
            <Field label="Date of Offer" value={formatDate(hrNotes.dateOfOffer)} />
            <Field label="Offer Acceptance Date" value={formatDate(hrNotes.offerAcceptanceDate)} />
            <Field label="Previous Experience (Years)" value={hrNotes.previousExperience} />
            <Field label="Previous CTC" value={formatAmount(hrNotes.previousCTC)} />
            <Field label="Notes" value={hrNotes.notes} />
            <Field label="Internal Remarks" value={hrNotes.internalRemarks} />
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
                {history.map(entry => {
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
                            {(entry.changes || []).map((change, index) => (
                              <div
                                className="edm-history-change"
                                key={`${entry._id}-${index}`}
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
