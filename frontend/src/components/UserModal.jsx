
import { useState } from 'react'
import axios from 'axios'
import '../styles/usermodal.css'
import { ROLES, getId, roleLabel } from './admin/users/userHelpers'
import { X, Plus, Trash2, UserRound, BriefcaseBusiness, Wallet, FileText, Laptop, ClipboardList } from 'lucide-react'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const toDateInput = (value) => {
  if (!value) return ''
  const str = String(value)
  return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : ''
}

const departments = [
  'Strategy', 'Creative', 'Social Media', 'Performance Marketing',
  'Content & Copywriting', 'Video Production', 'Client Servicing',
  'Business Development', 'Operations', 'HR', 'Finance', 'Technology', 'Other',
]

const skillsList = [
  'Strategy', 'Graphic Design', 'Video Editing', 'Motion Graphics',
  'Copywriting', 'Content Creation', 'Social Media Management',
  'Performance Marketing', 'SEO', 'Client Servicing',
  'Sales & Business Development', 'Project Management',
  'Operations', 'Finance', 'Technology', 'Other',
]

const toolsList = [
  'Adobe Creative Suite', 'Figma', 'Canva', 'Meta Business Suite',
  'Google Ads', 'Google Analytics', 'Google Workspace',
  'Project Management Software', 'Socials', 'AI Tools', 'Other',
]

const assetTypes = [
  'Laptop/Desktop', 'Mobile Phone', 'SIM Card', 'Headphones',
  'Camera Equipment', 'Other Equipment',
]

const documentTypes = [
  'Updated Resume', 'Aadhar Card', 'PAN Card', 'Address Proof',
  'Educational Certificates', 'Three Months Payslip',
  'Experience/Relieving Letter', 'Signed Offer Letter',
  'Signed Employment Agreement', 'Signed NDA', 'Medical Certificate',
  'Signed HR Manual', 'Background Verification (BGV) Report',
]

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'user',
  manager: '',
  avatar: '',
  employeeId: '',
  personal: {
    dob: '',
    gender: '',
    personalMobile: '',
    personalEmail: '',
    currentAddress: '',
    permanentAddress: '',
    emergencyContact: {
      name: '',
      relationship: '',
      mobile: '',
    },
  },
  employment: {
    type: 'Full-time',
    department: '',
    designation: '',
    joiningDate: '',
    status: 'Probation',
    probationMonths: 6,
    probationEndDate: '',
    reportingManager: '',
    functionalManager: '',
    workLocation: 'Mumbai Office',
  },
  responsibilities: {
    primaryRole: '',
    keyResponsibilities: [],
    kpis: [],
    departmentResponsibilities: '',
    skills: [],
    softwareTools: [],
    assignedBrands: [],
  },
  payroll: {
    salaryType: 'Monthly Fixed Salary',
    monthlyGrossSalary: '',
    basicSalary: '',
    hra: '',
    otherAllowances: '',
    salaryRevisionDate: '',
    nextAppraisalDate: '',
    incentiveStructure: '',
  },
  statutory: {
    pan: '',
    aadhaar: '',
    bankAccountHolder: '',
    bankName: '',
    accountNumber: '',
    ifsc: '',
    bankProof: null,
  },
  documents: [],
  verification: {
    status: 'Pending',
    verifiedBy: '',
    verificationDate: '',
  },
  assets: [],
  systemAccess: {
    officialEmail: '',
    socialsAccess: [],
  },
  hrNotes: {
    recruitmentSource: '',
    interviewer: '',
    offerDate: '',
    acceptanceDate: '',
    previousExperienceYears: '',
    previousCTC: '',
    notes: '',
    internalRemarks: '',
  },
}

const clone = (value) => JSON.parse(JSON.stringify(value))

function Field({ label, children, required, as: Tag = 'label' }) {
  return (
    <Tag className="hr-field">
      <span>{label}{required && <b className="hr-required"> *</b>}</span>
      {children}
    </Tag>
  )
}

function Input({ label, value, onChange, type = 'text', required, placeholder }) {
  return (
    <Field label={label} required={required}>
      <input
        type={type}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        required={required}
        placeholder={placeholder || ''}
      />
    </Field>
  )
}

function Select({ label, value, onChange, options, required }) {
  return (
    <Field label={label} required={required}>
      <select value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}>
        <option value="">Select {label}</option>
        {options.map(option => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </Field>
  )
}

function Textarea({ label, value, onChange, rows = 3 }) {
  return (
    <Field label={label}>
      <textarea rows={rows} value={value ?? ''} onChange={e => onChange(e.target.value)} />
    </Field>
  )
}

function MultiSelect({ label, options, value = [], onChange }) {
  return (
    <Field label={label} as="div">
      <div className="hr-checkbox-list">
        {options.map(option => (
          <label className="hr-checkbox" key={option}>
            <input
              type="checkbox"
              checked={value.includes(option)}
              onChange={e => {
                onChange(
                  e.target.checked
                    ? [...value, option]
                    : value.filter(item => item !== option)
                )
              }}
            />
            {option}
          </label>
        ))}
      </div>
    </Field>
  )
}

function ArrayEditor({ label, value = [], onChange, placeholder }) {
  const [text, setText] = useState('')

  const add = () => {
    const item = text.trim()
    if (!item) return
    onChange([...value, item])
    setText('')
  }

  return (
    <Field label={label} as="div">
      <div className="hr-array-editor">
        <div className="hr-array-input">
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={placeholder || `Add ${label.toLowerCase()}`}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
          <button type="button" onClick={add}><Plus size={16} /> Add</button>
        </div>
        <div className="hr-array-items">
          {value.map((item, index) => (
            <div className="hr-array-item" key={`${item}-${index}`}>
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                aria-label="Remove item"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </Field>
  )
}

function Section({ title, icon: Icon, children }) {
  return (
    <section className="hr-form-section">
      <div className="hr-section-heading">
        <div className="hr-section-icon"><Icon size={18} /></div>
        <h3>{title}</h3>
      </div>
      <div className="hr-form-grid">{children}</div>
    </section>
  )
}

// Builds the form state for a new user/employee (user = null) or an existing one.
function buildForm(user) {
  if (!user) return clone(emptyForm)

  const merged = {
    ...clone(emptyForm),
    ...user,
    personal: {
      ...clone(emptyForm.personal),
      ...(user.personal || {}),
      personalMobile: user.personal?.personalMobile || user.personal?.mobile || '',
      dob: toDateInput(user.personal?.dob),
      emergencyContact: {
        ...clone(emptyForm.personal.emergencyContact),
        ...(user.personal?.emergencyContact || {}),
      },
    },
    responsibilities: {
      ...clone(emptyForm.responsibilities),
      ...(user.responsibilities || {}),
    },
    payroll: {
      ...clone(emptyForm.payroll),
      ...(user.payroll || {}),
      monthlyGrossSalary: user.payroll?.monthlyGrossSalary ?? user.payroll?.grossSalary ?? '',
      salaryRevisionDate: toDateInput(user.payroll?.salaryRevisionDate),
      nextAppraisalDate: toDateInput(user.payroll?.nextAppraisalDate),
    },
    statutory: {
      ...clone(emptyForm.statutory),
      ...(user.statutory || {}),
      aadhaar: user.statutory?.aadhaar || user.statutory?.aadhaarReference || '',
      bankAccountHolder: user.statutory?.bankAccountHolder || user.statutory?.bankAccountHolderName || '',
      accountNumber: user.statutory?.accountNumber || user.statutory?.bankAccountNumber || '',
    },
    systemAccess: {
      ...clone(emptyForm.systemAccess),
      ...(user.systemAccess || {}),
      socialsAccess: user.systemAccess?.socialsAccess || user.systemAccess?.socialAccounts || [],
    },
    documents: user.documents || [],
    assets: (user.assets || []).map(asset => ({
      ...asset,
      issueDate: toDateInput(asset.issueDate),
      returnDate: toDateInput(asset.returnDate),
    })),
    manager: getId(user.manager),
    employment: {
      ...clone(emptyForm.employment),
      ...(user.employment || {}),
      probationMonths: user.employment?.probationMonths ?? user.employment?.probationPeriod ?? 6,
      joiningDate: toDateInput(user.employment?.joiningDate),
      probationEndDate: toDateInput(user.employment?.probationEndDate),
      reportingManager: getId(user.employment?.reportingManager),
      functionalManager: getId(user.employment?.functionalManager),
    },
    verification: {
      ...clone(emptyForm.verification),
      ...(user.verification || {}),
      verificationDate: toDateInput(user.verification?.verificationDate),
      verifiedBy: getId(user.verification?.verifiedBy),
    },
    hrNotes: {
      ...clone(emptyForm.hrNotes),
      ...(user.hrNotes || {}),
      offerDate: toDateInput(user.hrNotes?.offerDate || user.hrNotes?.dateOfOffer),
      acceptanceDate: toDateInput(user.hrNotes?.acceptanceDate || user.hrNotes?.offerAcceptanceDate),
      previousExperienceYears: user.hrNotes?.previousExperienceYears ?? user.hrNotes?.previousExperience ?? '',
      interviewer: getId(user.hrNotes?.interviewer),
    },
  }

  return merged
}

export default function UserModal({ user, users = [], me = null, mode = 'hr', onClose, onSaved }) {
  const [form, setForm] = useState(() => buildForm(user))
  const [sameAddress, setSameAddress] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const isAdminMode = mode === 'admin'
  const userId = getId(user)
  const isEdit = Boolean(userId)
  const isSelf = isEdit && userId === getId(me)
  const apiBase = isAdminMode ? '/api/admin' : '/api/hr'

  const update = (section, field, value) => {
    setForm(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }))
  }

  const updatePersonal = (field, value) => update('personal', field, value)
  const updateEmployment = (field, value) => update('employment', field, value)
  const updateResponsibilities = (field, value) => update('responsibilities', field, value)
  const updatePayroll = (field, value) => update('payroll', field, value)
  const updateStatutory = (field, value) => update('statutory', field, value)
  const updateVerification = (field, value) => update('verification', field, value)
  const updateSystemAccess = (field, value) => update('systemAccess', field, value)
  const updateHrNotes = (field, value) => update('hrNotes', field, value)

  const updateEmergency = (field, value) => {
    setForm(prev => ({
      ...prev,
      personal: {
        ...prev.personal,
        emergencyContact: {
          ...prev.personal.emergencyContact,
          [field]: value,
        },
      },
    }))
  }

  const updateArraySection = (section, field, value) => update(section, field, value)

  const calculateProbation = (joiningDate, months) => {
    if (!joiningDate) return ''
    const date = new Date(`${joiningDate}T00:00:00`)
    date.setMonth(date.getMonth() + Number(months || 6))
    return date.toISOString().slice(0, 10)
  }

  const calculateNextAppraisalDate = (joiningDate) => {
    if (!joiningDate) return ''
    const date = new Date(`${joiningDate}T00:00:00`)
    date.setFullYear(date.getFullYear() + 1)
    let appraisalYear = date.getFullYear()
    const aprilFirst = new Date(`${appraisalYear}-04-01T00:00:00`)
    if (aprilFirst < date) {
      appraisalYear += 1
    }
    return `${appraisalYear}-04-01`
  }

  const handleJoiningDate = (value) => {
    const appraisalDate = calculateNextAppraisalDate(value)
    setForm(prev => ({
      ...prev,
      employment: {
        ...prev.employment,
        joiningDate: value,
        probationEndDate: calculateProbation(value, 6),
      },
      payroll: {
        ...prev.payroll,
        salaryRevisionDate: appraisalDate,
        nextAppraisalDate: appraisalDate,
      },
    }))
  }

  const handleProbationMonths = (value) => {
    setForm(prev => ({
      ...prev,
      employment: {
        ...prev.employment,
        probationMonths: value,
        probationEndDate: calculateProbation(prev.employment.joiningDate, value),
      },
    }))
  }

  const uploadFile = async (file, folder = 'neuro/employees') => {
    if (!file) return null

    const data = new FormData()
    data.append('file', file)
    data.append('folder', folder)

    setUploading(true)
    setError('')

    try {
      const response = await axios.post(`${apiBase}/upload`, data, {
        withCredentials: true,
      })
      return response.data
    } catch (err) {
      setError(err.response?.data?.message || 'File upload failed')
      return null
    } finally {
      setUploading(false)
    }
  }

  const handlePhotoUpload = async (file) => {
    const uploaded = await uploadFile(file, 'neuro/employees/photos')
    if (!uploaded) return

    setForm(prev => ({
      ...prev,
      avatar: uploaded.secure_url || uploaded.url || '',
    }))
  }

  const handleDocumentUpload = async (category, file) => {
    const uploaded = await uploadFile(file, 'neuro/employees/documents')
    if (!uploaded) return

    setForm(prev => ({
      ...prev,
      documents: [
        ...prev.documents.filter(doc => doc.category !== category),
        {
          category,
          name: file.name,
          url: uploaded.secure_url || uploaded.url || '',
          publicId: uploaded.public_id || uploaded.publicId || '',
          resourceType: uploaded.resource_type || uploaded.resourceType || '',
          originalName: file.name,
          uploadedAt: new Date().toISOString(),
        },
      ],
    }))
  }

  const handleBankProofUpload = async (file) => {
    const uploaded = await uploadFile(file, 'neuro/employees/private')
    if (!uploaded) return

    updateStatutory('bankProof', {
      name: file.name,
      url: uploaded.secure_url || uploaded.url || '',
      publicId: uploaded.public_id || uploaded.publicId || '',
      resourceType: uploaded.resource_type || uploaded.resourceType || '',
      originalName: file.name,
      uploadedAt: new Date().toISOString(),
    })
  }

  const addAsset = () => {
    setForm(prev => ({
      ...prev,
      assets: [
        ...prev.assets,
        {
          asset: '',
          assetType: '',
          brand: '',
          model: '',
          serialNumber: '',
          assetId: '',
          issueDate: '',
          returnDate: '',
          condition: 'Good',
          conditionImage: '',
          ownershipType: 'Company Owned',
          ctcAmount: '',
          basicRent: '',
          gstAmount: '',
          totalRent: '',
        }
      ],
    }))
  }

  const updateAsset = (index, field, value) => {
    setForm(prev => ({
      ...prev,
      assets: prev.assets.map((asset, i) =>
        i === index ? { ...asset, [field]: value } : asset
      ),
    }))
  }

  const removeAsset = (index) => {
    setForm(prev => ({
      ...prev,
      assets: prev.assets.filter((_, i) => i !== index),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (uploading) {
      setError('Please wait for file upload to finish.')
      return
    }

    if (!form.name.trim()) {
      setError('Full Name is required.')
      return
    }

    if (!isEdit && form.password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    const payload = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim().toLowerCase() || `${form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')}@neuro.local`,
      manager: form.manager || null,
      personal: {
        ...form.personal,
        mobile: form.personal.personalMobile || '',
      },
      employment: {
        ...form.employment,
        probationPeriod: Number(form.employment.probationMonths || 6),
        reportingManager: form.employment.reportingManager || null,
        functionalManager: form.employment.functionalManager || null,
      },
      payroll: {
        ...form.payroll,
        grossSalary: form.payroll.monthlyGrossSalary || 0,
      },
      statutory: {
        ...form.statutory,
        aadhaarReference: form.statutory.aadhaar || '',
        bankAccountHolderName: form.statutory.bankAccountHolder || '',
        bankAccountNumber: form.statutory.accountNumber || '',
      },
      systemAccess: {
        ...form.systemAccess,
        socialAccounts: form.systemAccess.socialsAccess || [],
      },
      verification: {
        ...form.verification,
        verifiedBy: form.verification.verifiedBy || null,
        verificationDate:
          form.verification.status === 'Verified'
            ? form.verification.verificationDate || new Date().toISOString().slice(0, 10)
            : form.verification.verificationDate || '',
      },
      hrNotes: {
        ...form.hrNotes,
        dateOfOffer: form.hrNotes.offerDate || null,
        offerAcceptanceDate: form.hrNotes.acceptanceDate || null,
        previousExperience: form.hrNotes.previousExperienceYears || 0,
        interviewer: form.hrNotes.interviewer || null,
      },
    }

    delete payload.id
    delete payload._id
    delete payload.createdAt
    delete payload.isActive

    // HR sets a password only when onboarding; roles are managed by admins.
    if (!isAdminMode) delete payload.role
    if (isEdit) delete payload.password

    setSaving(true)

    try {
      const response = isEdit
        ? await axios.patch(`${apiBase}/users/${userId}`, payload, { withCredentials: true })
        : await axios.post(`${apiBase}/users`, payload, { withCredentials: true })

      onSaved?.(response.data)
      onClose?.()
    } catch (err) {
      setError(err.response?.data?.message || (isAdminMode ? 'Unable to save user.' : 'Unable to save employee.'))
    } finally {
      setSaving(false)
    }
  }

  const employeeOptions = users.filter(item => getId(item) !== userId)
  const employeeNames = employeeOptions.map(item => ({
    id: getId(item),
    label: `${item.name}${item.employeeId ? ` (${item.employeeId})` : ''}`,
  }))

  const managerOptions = employeeNames.map(item => (
    <option key={item.id} value={item.id}>{item.label}</option>
  ))

  const eyebrow = isAdminMode ? 'NEURO · ADMINISTRATION' : 'NEURO · HUMAN RESOURCES'
  const modalTitle = isAdminMode
    ? (isEdit ? 'Edit User Profile' : 'Add User')
    : (isEdit ? 'Edit Employee Profile' : 'Employee Onboarding')
  const modalSubtitle = isAdminMode
    ? 'Manage user account, role, employment details, documents and assets.'
    : 'Manage employee information, employment, documents and assets.'
  const submitLabel = isAdminMode
    ? (isEdit ? 'Save Changes' : 'Add User')
    : (isEdit ? 'Update Employee' : 'Create Employee')

  return (
    <div className="modal-overlay hr-modal-backdrop" onClick={onClose}>
      <div className="hr-modal" onClick={e => e.stopPropagation()}>
        <div className="hr-modal-header">
          <div>
            <span className="hr-modal-eyebrow">{eyebrow}</span>
            <h2>{modalTitle}</h2>
            <p>{modalSubtitle}</p>
          </div>
          <button type="button" className="hr-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="hr-modal-form">
          <Section title="01 · Basic Information" icon={UserRound}>
            <Input label="Employee ID" value={form.employeeId} onChange={value => setForm(prev => ({ ...prev, employeeId: value }))} placeholder="Auto-generated if empty" />
            <Input label="Full Name" value={form.name} required onChange={value => setForm(prev => ({ ...prev, name: value }))} />
            <Select label="Gender" value={form.personal.gender} options={['Female', 'Male', 'Other']} onChange={value => updatePersonal('gender', value)} />
            <Input label="Date of Birth" type="date" value={form.personal.dob} onChange={value => updatePersonal('dob', value)} />
            {!isEdit && (
              <Input label="Neuro Password" type="password" value={form.password} required onChange={value => setForm(prev => ({ ...prev, password: value }))} placeholder="Minimum 6 characters" />
            )}
            {/*<Input label="Official Email" type="email" value={form.email} required onChange={value => setForm(prev => ({ ...prev, email: value }))} />*/}

            {isAdminMode && (
              <Field label="Role" required>
                <select
                  value={form.role || 'user'}
                  onChange={e => setForm(prev => ({ ...prev, role: e.target.value }))}
                  disabled={isSelf}
                >
                  {[...ROLES].reverse().map(r => (
                    <option key={r} value={r}>{roleLabel(r)}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Profile Photograph">
              <div className="hr-upload-control">
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handlePhotoUpload(e.target.files?.[0])} />
                {form.avatar && <img src={form.avatar} alt="Employee" className="hr-avatar-preview" />}
              </div>
            </Field>


            <Input label="Personal Mobile" value={form.personal.personalMobile} onChange={value => updatePersonal('personalMobile', value)} />
            <Input label="Personal Email" type="email" value={form.personal.personalEmail} onChange={value => updatePersonal('personalEmail', value)} />
            <Input label="Current Address" value={form.personal.currentAddress} onChange={value => updatePersonal('currentAddress', value)} />
            <Textarea label="Permanent Address" value={form.personal.permanentAddress} onChange={value => updatePersonal('permanentAddress', value)} />
            <label className="hr-checkbox" style={{ gridColumn: '1 / -1', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={sameAddress}
                onChange={e => {
                  const checked = e.target.checked
                  setSameAddress(checked)
                  if (checked) {
                    updatePersonal('permanentAddress', form.personal.currentAddress)
                  }
                }}
              />
              Same as Current Address
            </label>
            {/*<Input label="Emergency Contact Name" value={form.personal.emergencyContact.name} onChange={value => updateEmergency('name', value)} />*/}
            <Input label="Emergency Relationship" value={form.personal.emergencyContact.relationship} onChange={value => updateEmergency('relationship', value)} />
            <Input label="Emergency Mobile" value={form.personal.emergencyContact.mobile} onChange={value => updateEmergency('mobile', value)} />
          </Section>

          <Section title="02 · Employment Details" icon={BriefcaseBusiness}>
            <Select label="Employment Type" required={!isAdminMode} value={form.employment.type} options={['Full-time', 'Internship']} onChange={value => updateEmployment('type', value)} />
            <Select label="Department" required={!isAdminMode} value={form.employment.department} options={departments} onChange={value => updateEmployment('department', value)} />
            <Input label="Designation" required={!isAdminMode} value={form.employment.designation} onChange={value => updateEmployment('designation', value)} />
            <Input label="Joining Date" required={!isAdminMode} type="date" value={form.employment.joiningDate} onChange={handleJoiningDate} />
            {/*<Select label="Employment Status" value={form.employment.status} options={['Probation', 'Confirmed', 'Notice Period', 'Resigned', 'Terminated', 'Absconded']} onChange={value => updateEmployment('status', value)} />*/}
            <Input label="Probation Duration (Months)" type="number" value={6} readOnly />
            <Input label="Probation End Date" type="date" value={form.employment.probationEndDate} onChange={value => updateEmployment('probationEndDate', value)} />
            <Field label="Reporting Manager">
              <select value={form.employment.reportingManager} onChange={e => updateEmployment('reportingManager', e.target.value)}>
                <option value="">Select manager</option>
                {managerOptions}
              </select>
            </Field>
            <Field label="Functional Manager">
              <select value={form.employment.functionalManager} onChange={e => updateEmployment('functionalManager', e.target.value)}>
                <option value="">Select manager</option>
                {managerOptions}
              </select>
            </Field>
            <Input label="Work Location" value={form.employment.workLocation} onChange={value => updateEmployment('workLocation', value)} />
            <Input
              label="Previous Designation"
              value={form.employment.previousDesignation || ''}
              onChange={value => update('employment', 'previousDesignation', value)}
              placeholder="Enter previous designation"
            />
            {/*<Field label="Direct Manager (Legacy)">
              <select value={form.manager || ''} onChange={e => setForm(prev => ({ ...prev, manager: e.target.value }))}>
                <option value="">No manager</option>
                {managerOptions}
              </select>
            </Field>*/}
          </Section>

          <Section title="03 · Roles & Responsibilities" icon={ClipboardList}>
            {/*<Textarea label="Primary Role" rows={4} value={form.responsibilities.primaryRole} onChange={value => updateResponsibilities('primaryRole', value)} />
            <Textarea label="Department Responsibilities" rows={4} value={form.responsibilities.departmentResponsibilities} onChange={value => updateResponsibilities('departmentResponsibilities', value)} />*/}
            <ArrayEditor label="KRAs" value={form.responsibilities.keyResponsibilities} onChange={value => updateArraySection('responsibilities', 'keyResponsibilities', value)} />
            <ArrayEditor label="KPIs" value={form.responsibilities.kpis} onChange={value => updateArraySection('responsibilities', 'kpis', value)} />
            <MultiSelect label="Skills Required" options={skillsList} value={form.responsibilities.skills} onChange={value => updateResponsibilities('skills', value)} />
            <MultiSelect label="Software & Tools" options={toolsList} value={form.responsibilities.softwareTools} onChange={value => updateResponsibilities('softwareTools', value)} />
            <ArrayEditor label="Assigned Brands / Accounts" value={form.responsibilities.assignedBrands} onChange={value => updateResponsibilities('assignedBrands', value)} placeholder="Enter brand or account name" />
          </Section>

          <Section title="04 · Payroll & Compensation" icon={Wallet}>
            <Select label="Salary Type" value={form.payroll.salaryType} options={['Monthly Fixed Salary', 'Stipend']} onChange={value => updatePayroll('salaryType', value)} />
            <Input label="Monthly Gross Salary (₹)" type="number" value={form.payroll.monthlyGrossSalary} onChange={value => updatePayroll('monthlyGrossSalary', value)} />
            <Input label="Basic Salary (₹)" type="number" value={form.payroll.basicSalary} onChange={value => updatePayroll('basicSalary', value)} />
            <Input label="HRA (₹)" type="number" value={form.payroll.hra} onChange={value => updatePayroll('hra', value)} />
            <Input label="Other Allowances (₹)" type="number" value={form.payroll.otherAllowances} onChange={value => updatePayroll('otherAllowances', value)} />
            <Input label="Salary Revision Date" type="date" value={form.payroll.salaryRevisionDate} onChange={value => updatePayroll('salaryRevisionDate', value)} />
            <Input label="Next Appraisal Date" type="date" value={form.payroll.nextAppraisalDate} onChange={value => updatePayroll('nextAppraisalDate', value)} />
            <Textarea label="Incentive Structure" value={form.payroll.incentiveStructure} onChange={value => updatePayroll('incentiveStructure', value)} />
          </Section>

          <Section title="05 · Statutory & Banking Details" icon={Wallet}>
            <Input label="PAN Number" value={form.statutory.pan} onChange={value => updateStatutory('pan', value.toUpperCase())} />
            <Input label="Aadhaar No." value={form.statutory.aadhaar} onChange={value => updateStatutory('aadhaar', value)} />
            <Input label="Bank Account Holder" value={form.statutory.bankAccountHolder} onChange={value => updateStatutory('bankAccountHolder', value)} />
            <Input label="Bank Name" value={form.statutory.bankName} onChange={value => updateStatutory('bankName', value)} />
            <Input label="Bank Account Number" value={form.statutory.accountNumber} onChange={value => updateStatutory('accountNumber', value)} />
            <Input label="IFSC Code" value={form.statutory.ifsc} onChange={value => updateStatutory('ifsc', value.toUpperCase())} />
            <Field label="Cancelled Cheque / Bank Proof">
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={e => handleBankProofUpload(e.target.files?.[0])} />
              {form.statutory.bankProof?.name && <small>{form.statutory.bankProof.name}</small>}
            </Field>
          </Section>

          <Section title="06 · Employee Documents" icon={FileText}>
            {documentTypes.map(category => {
              const doc = form.documents.find(item => item.category === category)
              return (
                <Field label={category} key={category}>
                  <div className="hr-document-upload">
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={e => handleDocumentUpload(category, e.target.files?.[0])}
                    />
                    <small>Upload documents in PDF format only.</small>
                    {doc && <small className="hr-uploaded-file">Uploaded: {doc.name}</small>}
                  </div>
                </Field>
              )
            })}
            <Select label="Background Verification" value={form.verification.status} options={['Pending', 'In Progress', 'Verify +', 'Verified -']} onChange={value => updateVerification('status', value)} />
            <Field label="Verified By">
              <select value={form.verification.verifiedBy || ''} onChange={e => updateVerification('verifiedBy', e.target.value)}>
                <option value="">Select verifier</option>
                {managerOptions}
              </select>
            </Field>
            <Input label="Verification Date" type="date" value={form.verification.verificationDate} onChange={value => updateVerification('verificationDate', value)} />
          </Section>

          <Section title="07 · Assets & Equipment" icon={Laptop}>
            <div className="hr-assets-area">
              <button type="button" className="hr-add-asset" onClick={addAsset}>
                <Plus size={16} /> Add Asset
              </button>
              {form.assets.map((asset, index) => (
                <div className="hr-asset-card" key={index}>
                  <div className="hr-asset-card-header">
                    <strong>Asset #{index + 1}</strong>
                    <button type="button" onClick={() => removeAsset(index)}><Trash2 size={16} /></button>
                  </div>
                  <div className="hr-form-grid">
                    <Select label="Asset Type" value={asset.assetType} options={assetTypes} onChange={value => updateAsset(index, 'assetType', value)} />
                    <Input label="Asset Name" value={asset.asset} onChange={value => updateAsset(index, 'asset', value)} />
                    <Input label="Brand" value={asset.brand} onChange={value => updateAsset(index, 'brand', value)} />
                    <Input label="Model" value={asset.model} onChange={value => updateAsset(index, 'model', value)} />
                    <Input label="Serial Number" value={asset.serialNumber} onChange={value => updateAsset(index, 'serialNumber', value)} />
                    <Input label="Asset ID" value={asset.assetId} onChange={value => updateAsset(index, 'assetId', value)} />
                    <Input label="Issue Date" type="date" value={asset.issueDate} onChange={value => updateAsset(index, 'issueDate', value)} />
                    <Input label="Return Date" type="date" value={asset.returnDate} onChange={value => updateAsset(index, 'returnDate', value)} />
                    <Select label="Condition" value={asset.condition} options={['New', 'Good', 'Fair', 'Damaged']} onChange={value => updateAsset(index, 'condition', value)} />
                    <Select
                      label="Ownership Type"
                      value={asset.ownershipType || 'Company Owned'}
                      options={['Company Owned', 'Rented']}
                      onChange={value => updateAsset(index, 'ownershipType', value)}
                    />

                    <Input
                      label="CTC / Asset Cost (₹)"
                      type="number"
                      value={asset.ctcAmount}
                      onChange={value => updateAsset(index, 'ctcAmount', value)}
                      placeholder="Enter asset cost"
                    />

                    {asset.ownershipType === 'Rented' && (
                      <>
                        <Input
                          label="Basic Rent (₹)"
                          type="number"
                          value={asset.basicRent}
                          onChange={value => updateAsset(index, 'basicRent', value)}
                          placeholder="Rent excluding GST"
                        />

                        <Input
                          label="GST Amount (₹)"
                          type="number"
                          value={asset.gstAmount}
                          onChange={value => updateAsset(index, 'gstAmount', value)}
                          placeholder="Enter GST amount"
                        />

                        <Input
                          label="Total Rent Amount (₹)"
                          type="number"
                          value={
                            (Number(asset.basicRent) || 0) +
                            (Number(asset.gstAmount) || 0)
                          }
                          readOnly
                        />
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Field label="Official Email Address">
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <input
                  type="text"
                  value={(form.systemAccess.officialEmail || '').replace(/@getunstoppable\.co\.in$/i, '')}
                  onChange={e => {
                    const username = e.target.value.replace(/@.*/, '').trim()
                    updateSystemAccess('officialEmail', username ? `${username}@getunstoppable.co.in` : '')
                  }}
                  placeholder="Enter username"
                  style={{ flex: 1, minWidth: 0 }}
                />
                <span style={{ whiteSpace: 'nowrap', padding: '0 10px' }}>
                  @getunstoppable.co.in
                </span>
              </div>
            </Field>
            {/*<Textarea label="Social Media / Brand Access" value={form.systemAccess.socialsAccess.join(', ')} onChange={value => updateSystemAccess('socialsAccess', value.split(',').map(item => item.trim()).filter(Boolean))} /> */}
          </Section>

          <Section title="09 · HR Notes & Recruitment" icon={ClipboardList}>
            <Select label="Recruitment Source" value={form.hrNotes.recruitmentSource} options={['LinkedIn', 'Naukri', 'Referral', 'Instagram', 'Website', 'Consultant', 'Indeed', 'Other']} onChange={value => updateHrNotes('recruitmentSource', value)} />
            <Field label="Interviewer">
              <select value={form.hrNotes.interviewer || ''} onChange={e => updateHrNotes('interviewer', e.target.value)}>
                <option value="">Select interviewer</option>
                {managerOptions}
              </select>
            </Field>
            <Input label="Offer Date" type="date" value={form.hrNotes.offerDate} onChange={value => updateHrNotes('offerDate', value)} />
            <Input label="Acceptance Date" type="date" value={form.hrNotes.acceptanceDate} onChange={value => updateHrNotes('acceptanceDate', value)} />
            <Input label="Previous Experience (Years)" type="number" value={form.hrNotes.previousExperienceYears} onChange={value => updateHrNotes('previousExperienceYears', value)} />
            <Input label="Previous CTC (₹)" type="number" value={form.hrNotes.previousCTC} onChange={value => updateHrNotes('previousCTC', value)} />
            <Textarea label="HR Notes" value={form.hrNotes.notes} onChange={value => updateHrNotes('notes', value)} />
            <Textarea label="Internal Remarks" value={form.hrNotes.internalRemarks} onChange={value => updateHrNotes('internalRemarks', value)} />
          </Section>

          {error && <div className="hr-form-error">{error}</div>}

          <div className="hr-modal-footer">
            <span>{uploading ? 'Uploading file...' : 'Fields marked * are required'}</span>
            <div>
              <button type="button" className="hr-cancel-btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="hr-save-btn" disabled={saving || uploading}>
                {saving ? 'Saving...' : submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
