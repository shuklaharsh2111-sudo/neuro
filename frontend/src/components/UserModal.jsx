import { useEffect, useState } from 'react'
import axios from 'axios'
import '../styles/usermodal.css'
import { ROLES, getId, roleLabel } from './admin/users/userHelpers'
import { X, Plus, Trash2, UserRound, BriefcaseBusiness, Wallet, FileText, Laptop, ClipboardList } from 'lucide-react'
import { designationsFor } from '../utils/designations'
import { isManager } from '../utils/roles'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const onlyDigits = value => String(value ?? '').replace(/\D/g, '')
const validateEmployeeForm = form => {
  const errors = {}
  const personal = form.personal || {}
  const currentAddress = personal.currentAddressDetails || {}
  const permanentAddress = personal.permanentAddressDetails || {}
  const statutory = form.statutory || {}
  const assets = form.assets || []
  const checks = [
    {
      key: 'email',
      value: form.email,
      valid: value => !value || EMAIL_RE.test(value.trim()),
      message: 'Please enter a valid official email address.',
    },
    {
      key: 'personal.personalEmail',
      value: personal.personalEmail,
      valid: value => !value || EMAIL_RE.test(value.trim()),
      message: 'Please enter a valid personal email address.',
    },
    {
      key: 'personal.personalMobile',
      value: personal.personalMobile,
      valid: value => !value || /^\d{10}$/.test(String(value).trim()),
      message: 'Personal Mobile must contain exactly 10 digits.',
    },
    {
      key: 'personal.emergencyContact.mobile',
      value: personal.emergencyContact?.mobile,
      valid: value => !value || /^\d{10}$/.test(String(value).trim()),
      message: 'Emergency Mobile must contain exactly 10 digits.',
    },
    {
      key: 'personal.currentAddressDetails.pincode',
      value: currentAddress.pincode,
      valid: value => !value || /^\d{6}$/.test(value),
      message: 'PIN Code must contain exactly 6 digits.',
    },
    {
      key: 'personal.permanentAddressDetails.pincode',
      value: permanentAddress.pincode,
      valid: value => !value || /^\d{6}$/.test(value),
      message: 'PIN Code must contain exactly 6 digits.',
    },
    {
      key: 'statutory.pan',
      value: statutory.pan,
      valid: value => !value || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value.toUpperCase()),
      message: 'Please enter a valid 10-character PAN number.',
    },
    {
      key: 'statutory.aadhaar',
      value: statutory.aadhaar,
      valid: value => !value || /^\d{12}$/.test(String(value).trim()),
      message: 'Aadhaar number must contain exactly 12 digits.',
    },
    {
      key: 'statutory.accountNumber',
      value: statutory.accountNumber,
      valid: value => !value || /^\d{9,18}$/.test(String(value).trim()),
      message: 'Bank Account Number must contain 9 to 18 digits.',
    },
    {
      key: 'statutory.ifsc',
      value: statutory.ifsc,
      valid: value => !value || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.toUpperCase()),
      message: 'Please enter a valid 11-character IFSC code.',
    },
    {
      key: 'payroll.monthlyGrossSalary',
      value: form.payroll?.monthlyGrossSalary,
      valid: value => value === '' || value === null || value === undefined ||
        (Number.isFinite(Number(value)) && Number(value) >= 0),
      message: 'Gross Salary cannot be negative or invalid.',
    },
    {
      key: 'hrNotes.previousExperienceYears',
      value: form.hrNotes?.previousExperienceYears,
      valid: value => value === '' || value === null || value === undefined ||
        (Number.isFinite(Number(value)) && Number(value) >= 0),
      message: 'Previous Experience cannot be negative.',
    },
    {
      key: 'hrNotes.previousCTC',
      value: form.hrNotes?.previousCTC,
      valid: value => value === '' || value === null || value === undefined ||
        (Number.isFinite(Number(value)) && Number(value) >= 0),
      message: 'Previous CTC cannot be negative.',
    },
  ]
  checks.forEach(check => {
    if (!check.valid(check.value)) {
      errors[check.key] = check.message
    }
  })
  assets.forEach((asset, index) => {
    if (asset.simContactNumber && !/^\d{10}$/.test(String(asset.simContactNumber).trim())) {
      errors[`assets.${index}.simContactNumber`] =
        'SIM Contact Number must contain exactly 10 digits.'
    }
    for (const field of ['ctcAmount', 'basicRent', 'gstAmount']) {
      const value = asset[field]
      if (
        value !== '' &&
        value !== null &&
        value !== undefined &&
        (!Number.isFinite(Number(value)) || Number(value) < 0)
      ) {
        errors[`assets.${index}.${field}`] =
          `${field} cannot be negative or invalid.`
      }
    }
  })
  return errors
}
const toDateInput = (value) => {
  if (!value) return ''
  const str = String(value)
  return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : ''
}
const formatStamp = value => {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}
// Filled details are locked when editing; only uploads (documents, photo, bank proof) and
// still-empty fields can change. Workflow fields stay editable: role, status and BGV.
const LOCK_EXEMPT = ['role', 'password', 'avatar', 'verification', 'employment.status', 'statutory.bankProof', 'documents', 'responsibilities.assignedBrands']
// Form field -> name it is saved under (the edit history records the saved name).
const SAVED_AS = {
  'personal.personalMobile': 'personal.mobile',
  'employment.probationMonths': 'employment.probationPeriod',
  'payroll.monthlyGrossSalary': 'payroll.grossSalary',
  'statutory.aadhaar': 'statutory.aadhaarReference',
  'statutory.bankAccountHolder': 'statutory.bankAccountHolderName',
  'statutory.accountNumber': 'statutory.bankAccountNumber',
  'hrNotes.offerDate': 'hrNotes.dateOfOffer',
  'hrNotes.acceptanceDate': 'hrNotes.offerAcceptanceDate',
  'hrNotes.previousExperienceYears': 'hrNotes.previousExperience',
  'systemAccess.socialsAccess': 'systemAccess.socialAccounts',
}
const isFilled = value => {
  if (Array.isArray(value)) return value.length > 0
  if (value === null || value === undefined) return false
  if (typeof value === 'number') return value !== 0
  return String(value).trim() !== ''
}
const valueAt = (obj, path) => path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj)
const departments = [
  'Strategy', 'Creative', 'Social Media', 'Performance Marketing',
  'Content & Copywriting', 'Video Production', 'Client Servicing',
  'Business Development', 'Operations', 'HR', 'Finance', 'Technology', 'Other',
]
const getDepartmentOptions = (users, currentDepartment) => [
  ...new Set([
    ...departments.filter(item => item !== 'Other'),
    ...users.map(user => user.employment?.department).filter(item => item && item !== 'Other'),
    ...(currentDepartment && currentDepartment !== 'Other' ? [currentDepartment] : []),
  ]),
  'Other',
]
const skillsList = [
  'Strategy', 'Graphic Design', 'Video Editing', 'Motion Graphics',
  'Copywriting', 'Content Creation', 'Social Media Management',
  'Performance Marketing', 'SEO', 'Client Servicing',
  'Sales & Business Development', 'Project Management',
  'Operations', 'Finance', 'Technology', 'Microsoft Office', 'Other',
]
const toolsList = [
  'Adobe Creative Suite', 'Figma', 'Canva', 'Meta Business Suite',
  'Google Ads', 'Google Analytics', 'Google Workspace',
  'Project Management Software', 'Socials', 'AI Tools', 'Other',
]
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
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
    bloodGroup: '',
    personalMobile: '',
    personalEmail: '',
    currentAddress: '',
    permanentAddress: '',
    currentAddressDetails: {
      flatRoomNo: '',
      buildingName: '',
      street: '',
      area: '',
      landmark: '',
      city: '',
      state: '',
      pincode: '',
      country: 'India',
    },
    permanentAddressDetails: {
      flatRoomNo: '',
      buildingName: '',
      street: '',
      area: '',
      landmark: '',
      city: '',
      state: '',
      pincode: '',
      country: 'India',
    },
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
    workLocation: 'Andheri Mumbai',
  },
  responsibilities: {
    primaryRole: '',
    keyResponsibilities: [],
    kpis: [],
    departmentResponsibilities: '',
    skills: [],
    softwareTools: [],
    assignedBrands: [],
    aiAccess: {
      aiName: '',
      purpose: '',
    },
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
function Field({ label, children, required, as: Tag = 'label', locked = false, trail = '' }) {
  const note = [locked ? 'Locked (already filled)' : '', trail].filter(Boolean).join(' · ')
  return (
    <Tag className={`hr-field${locked ? ' hr-field--locked' : ''}`}>
      <span>{label}{required && <b className="hr-required"> *</b>}</span>
      {children}
      {note && <small className="hr-field-trail">{note}</small>}
    </Tag>
  )
}
function Input({
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  required,
  placeholder,
  readOnly,
  locked,
  trail,
  maxLength,
  error,
  validationKey,
  onErrorClear,
}) {
  return (
    <Field label={label} required={required} locked={locked} trail={trail}>
      <input
        type={type}
        value={value ?? ''}
        data-validation-field={validationKey}
        className={error ? 'hr-input-error' : ''}
        onChange={e => {
          onChange?.(e.target.value)
          if (validationKey) onErrorClear?.(validationKey)
        }}
        onBlur={onBlur}
        required={required}
        placeholder={placeholder || ''}
        readOnly={readOnly || locked}
        maxLength={maxLength}
      />
      {error && (
        <small className="hr-validation-error" role="alert">
          {error}
        </small>
      )}
    </Field>
  )
}
function Select({ label, value, onChange, options, required, locked, trail }) {
  return (
    <Field label={label} required={required} locked={locked} trail={trail}>
      <select value={value ?? ''} onChange={e => onChange(e.target.value)} required={required} disabled={locked}>
        <option value="">Select {label}</option>
        {options.map(option => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </Field>
  )
}
function Textarea({ label, value, onChange, rows = 3, locked, trail }) {
  return (
    <Field label={label} locked={locked} trail={trail}>
      <textarea rows={rows} value={value ?? ''} onChange={e => onChange(e.target.value)} readOnly={locked} />
    </Field>
  )
}
function MultiSelect({ label, options, value = [], onChange, locked, trail }) {
  const [customValue, setCustomValue] = useState('')
  const [customOptions, setCustomOptions] = useState([])
  const allOptions = [
    ...options.filter(option => option !== 'Other'),
    ...customOptions,
    'Other',
  ]
  const addCustomOption = () => {
    const newOption = customValue.trim()
    if (!newOption || newOption === 'Other') return
    const existing = allOptions.find(
      option => option.toLowerCase() === newOption.toLowerCase()
    )
    if (existing) {
      if (!value.includes(existing)) {
        onChange([...value, existing])
      }
    } else {
      setCustomOptions(prev => [...prev, newOption])
      onChange([...value, newOption])
    }
    setCustomValue('')
  }
  return (
    <Field label={label} as="div" locked={locked} trail={trail}>
      <div className="hr-checkbox-list">
        {allOptions.map(option => (
          <label className="hr-checkbox" key={option}>
            <input
              type="checkbox"
              checked={value.includes(option)}
              disabled={locked}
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
      {value.includes('Other') && (
        <input
          type="text"
          value={customValue}
          disabled={locked}
          placeholder={`Enter custom ${label.toLowerCase()} and press Enter`}
          onChange={e => setCustomValue(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addCustomOption()
            }
          }}
          style={{
            width: '100%',
            marginTop: 10,
            padding: '10px 12px',
            borderRadius: 8,
          }}
        />
      )}
    </Field>
  )
}
function ArrayEditor({ label, value = [], onChange, placeholder, locked, trail }) {
  const [text, setText] = useState('')
  const add = () => {
    const item = text.trim()
    if (!item) return
    onChange([...value, item])
    setText('')
  }
  return (
    <Field label={label} as="div" locked={locked} trail={trail}>
      <div className="hr-array-editor">
        {!locked && <div className="hr-array-input">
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
        </div>}
        <div className="hr-array-items">
          {value.map((item, index) => (
            <div className="hr-array-item" key={`${item}-${index}`}>
              <span>{item}</span>
              {!locked && (
                <button
                  type="button"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  aria-label="Remove item"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </Field>
  )
}
function Section({ title, icon: Icon, rightSlot = null, children }) {
  return (
    <section className="hr-form-section">
      <div className="hr-section-heading">
        <div className="hr-section-icon"><Icon size={18} /></div>
        <h3>{title}</h3>
        {rightSlot && <div className="hr-section-right">{rightSlot}</div>}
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
      bloodGroup: user.personal?.bloodGroup || '',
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
      aiAccess: {
        ...clone(emptyForm.responsibilities.aiAccess),
        ...(user.responsibilities?.aiAccess || {}),
      },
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
    currentAddressDetails: {
      ...clone(emptyForm.personal.currentAddressDetails),
      ...(user.personal?.currentAddressDetails || {}),
    },
    permanentAddressDetails: {
      ...clone(emptyForm.personal.permanentAddressDetails),
      ...(user.personal?.permanentAddressDetails || {}),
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
  const [history, setHistory] = useState([])
  const [original] = useState(() => (user ? buildForm(user) : null))
  const [customDepartmentMode, setCustomDepartmentMode] = useState(false)
  const [customDesignationMode, setCustomDesignationMode] = useState(false)
  const [validationErrors, setValidationErrors] = useState({})
  const isAdminMode = mode === 'admin'
  const userId = getId(user)
  const isEdit = Boolean(userId)
  const isSelf = isEdit && userId === getId(me)
  const apiBase = isAdminMode ? '/api/admin' : '/api/hr'
  // Who changed this record before, and when (shown at the top of the edit form).
  useEffect(() => {
    if (!isEdit) return undefined
    let cancelled = false
    axios
      .get(`${apiBase}/users/${userId}/edit-history`, { withCredentials: true })
      .then(({ data }) => { if (!cancelled) setHistory(data.history || []) })
      .catch(() => { if (!cancelled) setHistory([]) })
    return () => { cancelled = true }
  }, [isEdit, apiBase, userId])
  useEffect(() => {
    if (isEdit) return undefined
    let cancelled = false
    axios
      .get(`${apiBase}/next-employee-id`, { withCredentials: true })
      .then(({ data }) => {
        if (!cancelled) {
          setForm(prev => ({
            ...prev,
            employeeId: prev.employeeId || data.employeeId,
          }))
        }
      })
      .catch(() => { })
    return () => { cancelled = true }
  }, [isEdit, apiBase])
  const isLocked = path =>
    Boolean(
      isEdit && original &&
      !LOCK_EXEMPT.some(item => path === item || path.startsWith(`${item}.`)) &&
      isFilled(valueAt(original, path))
    )
  // "Updated by NAME (role) · date, time" for the latest saved change to a field.
  const trailFor = key => {
    const target = SAVED_AS[key] || key
    const entry = history.find(item =>
      (item.changes || []).some(change => change.field === target || change.field.startsWith(`${target}.`))
    )
    if (!entry) return ''
    const who = entry.editorName || entry.editedBy?.name || 'Unknown'
    return `Updated by ${who}${entry.editorRole ? ` (${entry.editorRole})` : ''} · ${formatStamp(entry.editedAt)}`
  }
  const lk = path => ({ locked: isLocked(path), trail: trailFor(path) })
  const originalAssetCount = original?.assets?.length || 0
  const isAssetLocked = (index, field) =>
    Boolean(isEdit && index < originalAssetCount && isFilled(original.assets[index]?.[field]))
  const lkAsset = (index, field) => ({ locked: isAssetLocked(index, field) })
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
  const updateAddress = (section, field, value) => {
    setForm(prev => {
      const updatedAddress = {
        ...prev.personal[section],
        [field]: value,
      }
      return {
        ...prev,
        personal: {
          ...prev.personal,
          [section]: updatedAddress,
          ...(section === 'currentAddressDetails' && sameAddress
            ? { permanentAddressDetails: { ...updatedAddress } }
            : {}),
        },
      }
    })
  }
  const lookupPincode = async (section, pincode) => {
    const pin = String(pincode || '').trim()
    if (!/^\d{6}$/.test(pin)) {
      return
    }
    try {
      setError('')
      const { data } = await axios.get(
        `https://api.postalpincode.in/pincode/${pin}`,
        { timeout: 10000 }
      )
      const result = data?.[0]
      if (result?.Status !== 'Success' || !result.PostOffice?.length) {
        setError(`No address details found for PIN Code ${pin}.`)
        return
      }
      const postOffice = result.PostOffice[0]
      setForm(prev => {
        const updatedAddress = {
          ...prev.personal[section],
          city: postOffice.District || prev.personal[section].city,
          state: postOffice.State || prev.personal[section].state,
          country: postOffice.Country || prev.personal[section].country,
        }
        return {
          ...prev,
          personal: {
            ...prev.personal,
            [section]: updatedAddress,
            ...(section === 'currentAddressDetails' && sameAddress
              ? { permanentAddressDetails: { ...updatedAddress } }
              : {}),
          },
        }
      })
    } catch (err) {
      console.error('PIN code lookup failed:', err)
      setError(
        'Unable to fetch PIN Code details. Please check your internet connection and try again.'
      )
    }
  }
  const copyCurrentAddress = (checked) => {
    setSameAddress(checked)
    if (checked) {
      setForm(prev => ({
        ...prev,
        personal: {
          ...prev.personal,
          permanentAddressDetails: {
            ...prev.personal.currentAddressDetails,
          },
        },
      }))
    }
  }
  const updateEmployment = (field, value) => update('employment', field, value)
  const updateResponsibilities = (field, value) => update('responsibilities', field, value)
  const updateAiAccess = (field, value) => {
    setForm(prev => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        aiAccess: {
          ...(prev.responsibilities?.aiAccess || {}),
          [field]: value,
        },
      },
    }))
  }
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
  const grossSalary = Math.max(0, Number(form.payroll.monthlyGrossSalary) || 0)
  const basicSalary = grossSalary * 0.5
  const hra = basicSalary * 0.5
  const specialAllowance = basicSalary * 0.5
  const professionalTax = (() => {
    const gender = form.personal.gender
    if (gender === 'Male') {
      if (grossSalary <= 7500) return 0
      if (grossSalary <= 10000) return 175
      return 200
    }
    if (gender === 'Female') {
      if (grossSalary <= 25000) return 0
      return 200
    }
    return 0
  })()
  const annualPT = professionalTax > 0 ? professionalTax * 11 + 300 : 0
  const annualGross = grossSalary * 12
  const monthlyNet = grossSalary - professionalTax
  const annualNet = annualGross - annualPT
  const formatSalary = value =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    })}`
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
    if (!(file instanceof File) || file.size === 0) {
      setError('Selected file is empty or invalid. Please select another file.')
      return null
    }
    const data = new FormData()
    data.append('file', file, file.name)
    data.append('folder', folder)
    setUploading(true)
    setError('')
    try {
      const response = await axios.post(`${apiBase}/upload`, data, {
        withCredentials: true,
      })
      return response.data
    } catch (err) {
      console.error('File upload error:', {
        name: file.name,
        size: file.size,
        type: file.type,
        response: err.response?.data,
      })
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
  const multipleDocumentCategories = [
    'Educational Certificates',
    'Three Months Payslip',
  ]
  const handleDocumentUpload = async (category, file) => {
    if (!(file instanceof File) || file.size === 0) {
      setError('Please select a valid, non-empty PDF file.')
      return
    }
    setError('')
    const uploaded = await uploadFile(file, 'neuro/employees/documents')
    if (!uploaded) return
    const newDocument = {
      category,
      name: file.name,
      url: uploaded.secure_url || uploaded.url || '',
      publicId: uploaded.public_id || uploaded.publicId || '',
      resourceType: uploaded.resource_type || uploaded.resourceType || '',
      originalName: file.name,
      uploadedAt: new Date().toISOString(),
      uploadedBy: me?.name || me?.email || '',
      uploadedByRole: me?.role || '',
    }
    setForm(prev => ({
      ...prev,
      documents: multipleDocumentCategories.includes(category)
        ? [...prev.documents, newDocument]
        : [
          ...prev.documents.filter(doc => doc.category !== category),
          newDocument,
        ],
    }))
  }
  const handleDocumentRemove = (category, index) => {
    setForm(prev => ({
      ...prev,
      documents: prev.documents.filter((doc, i) => {
        if (doc.category !== category) return true
        const categoryIndex = prev.documents
          .slice(0, i)
          .filter(item => item.category === category).length
        return categoryIndex !== index
      }),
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
  const handleAssetImageUpload = async (index, file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Asset image must be under 5MB.')
      return
    }
    const uploaded = await uploadFile(file, 'neuro/employees/assets')
    if (!uploaded) return
    updateAsset(index, 'assetImage', {
      name: file.name,
      url: uploaded.secure_url || uploaded.url || '',
      publicId: uploaded.public_id || uploaded.publicId || '',
      resourceType: uploaded.resource_type || uploaded.resourceType || '',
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
          assetImage: {
            name: '',
            url: '',
            publicId: '',
            resourceType: '',
          },
          simType: '',
          telecomProvider: '',
          simContactNumber: '',
          ownershipType: 'Company Owned',
          ctcAmount: '',
          basicRent: '',
          gstAmount: '',
          totalRent: '',
        },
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
  const clearValidationError = key => {
    setValidationErrors(prev => {
      if (!prev[key]) return prev
      const updated = { ...prev }
      delete updated[key]
      return updated
    })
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
    const errors = validateEmployeeForm(form)
    setValidationErrors(errors)
    if (Object.keys(errors).length > 0) {
      setError('')
      const firstErrorKey = Object.keys(errors)[0]
      requestAnimationFrame(() => {
        const invalidField = document.querySelector(
          `[data-validation-field="${firstErrorKey}"]`
        )
        if (invalidField) {
          invalidField.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          })
          invalidField.focus({ preventScroll: true })
        }
      })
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
        grossSalary,
        basicSalary,
        hra,
        otherAllowances: specialAllowance,
        professionalTax,
        netSalary: monthlyNet,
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
  // Reporting Manager lists only the manager of the selected department. A department manager may report to anyone.
  const norm = value => String(value || '').trim().toLowerCase()
  const department = form.employment.department
  const reportingOptions = isManager(form.employment)
    ? employeeOptions
    : employeeOptions.filter(item => isManager(item.employment) && item.accountStatus !== 'deleted' &&
        norm(item.employment?.department) === norm(department))
  const savedManagerId = form.employment.reportingManager
  // A saved manager from outside the list stays visible, so it is not mistaken for empty.
  const savedOutsider = employeeOptions.find(item =>
    getId(item) === savedManagerId && !reportingOptions.includes(item))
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
  const basicInfoEmployeeIdBadge = (
    <span className="hr-header-emp-id">
      Employee ID: <strong>{form.employeeId || '—'}</strong>
    </span>
  )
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
          <Section title="01 · Basic Information" icon={UserRound} rightSlot={basicInfoEmployeeIdBadge}>
            <div className="hr-form-row-2">
              <Input
                label="Full Name"
                value={form.name}
                required
                onChange={value => setForm(prev => ({ ...prev, name: value }))}
                {...lk('name')}
              />
              <Field label="Profile Photograph" trail={trailFor('avatar')}>
                <div className="hr-upload-control">
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handlePhotoUpload(e.target.files?.[0])} />
                  {form.avatar && <img src={form.avatar} alt="Employee" className="hr-avatar-preview" />}
                </div>
              </Field>
            </div>
            <div className="hr-form-row-3">
              <Input
                label="Date of Birth"
                type="date"
                value={form.personal.dob}
                onChange={value => updatePersonal('dob', value)}
                {...lk('personal.dob')}
              />
              <Select
                label="Gender"
                value={form.personal.gender}
                options={['Female', 'Male', 'Other']}
                onChange={value => updatePersonal('gender', value)}
                {...lk('personal.gender')}
              />
              <Select
                label="Blood Group"
                value={form.personal.bloodGroup}
                options={bloodGroups}
                onChange={value => updatePersonal('bloodGroup', value)}
                {...lk('personal.bloodGroup')}
              />
    // Client Servicing users can have at most MAX_CS_BRANDS brands (the server enforces this too).
    const brandCount = new Set((form.responsibilities.assignedBrands || []).map(b => String(b).trim().toLowerCase())).size
    const validationMessage =
      isClientServicingDept(form.employment.department) && brandCount > MAX_CS_BRANDS
        ? `A Client Servicing user can have at most ${MAX_CS_BRANDS} brands. Remove ${brandCount - MAX_CS_BRANDS} in Responsibilities → Assigned Brands.`
        : ''
    if (validationMessage) {
      {/*if (validationMessage) {
      setError(validationMessage)
      return
    */}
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
          grossSalary,
          basicSalary,
          hra,
          otherAllowances: specialAllowance,
          professionalTax,
          netSalary: monthlyNet,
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
    const basicInfoEmployeeIdBadge = (
      <span className="hr-header-emp-id">
        Employee ID: <strong>{form.employeeId || '—'}</strong>
      </span>
    )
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
            <Section title="01 · Basic Information" icon={UserRound} rightSlot={basicInfoEmployeeIdBadge}>
              <div className="hr-form-row-2">
                <Input
                  label="Full Name"
                  value={form.name}
                  required
                  onChange={value => setForm(prev => ({ ...prev, name: value }))}
                  {...lk('name')}
                />
                <Field label="Profile Photograph" trail={trailFor('avatar')}>
                  <div className="hr-upload-control">
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handlePhotoUpload(e.target.files?.[0])} />
                    {form.avatar && <img src={form.avatar} alt="Employee" className="hr-avatar-preview" />}
                  </div>
                </Field>
              </div>
              <div className="hr-form-row-3">
                <Input
                  label="Date of Birth"
                  type="date"
                  value={form.personal.dob}
                  onChange={value => updatePersonal('dob', value)}
                  {...lk('personal.dob')}
                />
                <Select
                  label="Gender"
                  value={form.personal.gender}
                  options={['Female', 'Male', 'Other']}
                  onChange={value => updatePersonal('gender', value)}
                  {...lk('personal.gender')}
                />
                <Select
                  label="Blood Group"
                  value={form.personal.bloodGroup}
                  options={bloodGroups}
                  onChange={value => updatePersonal('bloodGroup', value)}
                  {...lk('personal.bloodGroup')}
                />
              </div>
              {(isAdminMode || !isEdit) && (
                <div className={isAdminMode && !isEdit ? 'hr-form-row-2' : 'hr-form-row-1'}>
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
                  {!isEdit && (
                    <Input
                      label="Neuro Password"
                      type="password"
                      value={form.password}
                      required
                      onChange={value => setForm(prev => ({ ...prev, password: value }))}
                      placeholder="Minimum 6 characters"
                    />
                  )}
                </div>
              )}
              <div className="hr-form-row-2">
                <Input
                  label="Personal Mobile"
                  type="tel"
                  maxLength={10}
                  value={form.personal.personalMobile}
                  onChange={value =>
                    updatePersonal('personalMobile', onlyDigits(value).slice(0, 10))
                  }
                  {...lk('personal.personalMobile')}
                  error={validationErrors['personal.personalMobile']}
                  validationKey="personal.personalMobile"
                  onErrorClear={clearValidationError}
                />
                <Input
                  label="Personal Email"
                  type="email"
                  value={form.personal.personalEmail}
                  onChange={value => updatePersonal('personalEmail', value)}
                  {...lk('personal.personalEmail')}
                  error={validationErrors['personal.personalEmail']}
                  validationKey="personal.personalEmail"
                  onErrorClear={clearValidationError}
                />
                <div className="hr-form-row-3">
                  <Input label="Emergency Contact Name" value={form.personal.emergencyContact.name} onChange={value => updateEmergency('name', value)} {...lk('personal.emergencyContact.name')} />
                  <Input label="Emergency Relationship" value={form.personal.emergencyContact.relationship} onChange={value => updateEmergency('relationship', value)} {...lk('personal.emergencyContact.relationship')} />
                  <Input label="Emergency Mobile" type="tel" maxLength={10} value={form.personal.emergencyContact.mobile} onChange={value => updateEmergency('mobile', onlyDigits(value).slice(0, 10))} {...lk('personal.emergencyContact.mobile')}
                    error={validationErrors['personal.emergencyContact.mobile']}
                    validationKey="personal.emergencyContact.mobile"
                    onErrorClear={clearValidationError} />
                </div>
              </div>
              <div className="hr-address-heading" style={{ gridColumn: '1 / -1' }}>
                <strong>Current Address</strong>
                <small>Enter your complete residential address.</small>
              </div>
              <div className="hr-form-row-3">
                {[
                  ['flatRoomNo', 'Flat / House No.'],
                  ['buildingName', 'Building / Apartment Name'],
                  ['street', 'Street / Road Name'],
                ].map(([field, label]) => (
                  <Input
                    key={`current-${field}`}
                    label={label}
                    value={form.personal.currentAddressDetails[field]}
                    onChange={value =>
                      updateAddress(
                        'currentAddressDetails',
                        field,
                        field === 'pincode'
                          ? onlyDigits(value).slice(0, 6)
                          : value
                      )
                    }
                    onBlur={
                      field === 'pincode'
                        ? () => lookupPincode(
                          'currentAddressDetails',
                          form.personal.currentAddressDetails.pincode
                        )
                        : undefined
                    }
                    maxLength={field === 'pincode' ? 6 : undefined}
                    {...lk(`personal.currentAddressDetails.${field}`)}
                  />
                ))}
              </div>
              <div className="hr-form-row-3">
                {[
                  ['area', 'Area / Locality'],
                  ['landmark', 'Landmark (Optional)'],
                  ['pincode', 'PIN Code'],
                ].map(([field, label]) => (
                  <Input
                    key={`current-${field}`}
                    label={label}
                    value={form.personal.currentAddressDetails[field]}
                    onChange={value =>
                      updateAddress(
                        'currentAddressDetails',
                        field,
                        field === 'pincode'
                          ? onlyDigits(value).slice(0, 6)
                          : value
                      )
                    }
                    onBlur={
                      field === 'pincode'
                        ? () => lookupPincode(
                          'currentAddressDetails',
                          form.personal.currentAddressDetails.pincode
                        )
                        : undefined
                    }
                    maxLength={field === 'pincode' ? 6 : undefined}
                    {...lk(`personal.currentAddressDetails.${field}`)}
                    error={validationErrors['personal.currentAddressDetails.pincode']}
                    validationKey="personal.currentAddressDetails.pincode"
                    onErrorClear={clearValidationError}
                  />
                ))}
              </div>
              <div className="hr-form-row-3">
                {[
                  ['city', 'City'],
                  ['state', 'State'],
                  ['country', 'Country'],
                ].map(([field, label]) => (
                  <Input
                    key={`current-${field}`}
                    label={label}
                    value={form.personal.currentAddressDetails[field]}
                    onChange={value => updateAddress('currentAddressDetails', field, value)}
                    {...lk(`personal.currentAddressDetails.${field}`)}
                  />
                ))}
              </div>
              <div className="hr-address-heading" style={{ gridColumn: '1 / -1' }}>
                <div className="hr-address-heading-top">
                  <strong>Permanent Address</strong>
                </div>
                <small>Enter your permanent residential address.</small>
              </div>
              <label className="hr-checkbox" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={sameAddress} onChange={e => copyCurrentAddress(e.target.checked)} />
                Same as Current Address
              </label>
              <div className="hr-form-row-3">
                {[
                  ['flatRoomNo', 'Flat / House No.'],
                  ['buildingName', 'Building / Apartment Name'],
                  ['street', 'Street / Road Name'],
                ].map(([field, label]) => (
                  <Input
                    key={`permanent-${field}`}
                    label={label}
                    value={form.personal.permanentAddressDetails[field]}
                    onChange={value => updateAddress('permanentAddressDetails', field, value)}
                    {...lk(`personal.permanentAddressDetails.${field}`)}
                    readOnly={sameAddress}
                  />
                ))}
              </div>
              <div className="hr-form-row-3">
                {[
                  ['area', 'Area / Locality'],
                  ['landmark', 'Landmark (Optional)'],
                  ['pincode', 'PIN Code'],
                ].map(([field, label]) => (
                  <Input
                    key={`permanent-${field}`}
                    label={label}
                    value={form.personal.permanentAddressDetails[field]}
                    onChange={value =>
                      updateAddress(
                        'permanentAddressDetails',
                        field,
                        field === 'pincode'
                          ? onlyDigits(value).slice(0, 6)
                          : value
                      )
                    }
                    onBlur={
                      field === 'pincode'
                        ? () => lookupPincode(
                          'permanentAddressDetails',
                          form.personal.permanentAddressDetails.pincode
                        )
                        : undefined
                    }
                    maxLength={field === 'pincode' ? 6 : undefined}
                    {...lk(`personal.permanentAddressDetails.${field}`)}
                    readOnly={sameAddress}
                    error={validationErrors['personal.permanentAddressDetails.pincode']}
                    validationKey="personal.permanentAddressDetails.pincode"
                    onErrorClear={clearValidationError}
                  />
                ))}
              </div>
              <div className="hr-form-row-3">
                {[
                  ['city', 'City'],
                  ['state', 'State'],
                  ['country', 'Country'],
                ].map(([field, label]) => (
                  <Input
                    key={`permanent-${field}`}
                    label={label}
                    value={form.personal.permanentAddressDetails[field]}
                    onChange={value => updateAddress('permanentAddressDetails', field, value)}
                    {...lk(`personal.permanentAddressDetails.${field}`)}
                    readOnly={sameAddress}
                  />
                ))}
              </div>
            </Section>
            <Section title="02 · Employment Details" icon={BriefcaseBusiness}>
              <div className={form.employment.type === 'Internship' ? 'hr-form-row-2' : 'hr-form-row-1'}>
                <Select
                  label="Employment Type"
                  required={!isAdminMode}
                  value={form.employment.type}
                  options={['Full-time', 'Internship']}
                  onChange={value => {
                    updateEmployment('type', value)
                    if (value === 'Full-time') {
                      updatePayroll('salaryType', 'Monthly Fixed Salary')
                    } else if (value === 'Internship') {
                      updatePayroll('salaryType', 'Stipend')
                    }
                  }}
                  {...lk('employment.type')}
                />
                {form.employment.type === 'Internship' && (
                  <Select
                    label="Internship Payment Type"
                    value={form.payroll.salaryType}
                    options={['Monthly Fixed Salary', 'Stipend', 'Unpaid']}
                    onChange={value => {
                      updatePayroll('salaryType', value)
                      if (value === 'Unpaid') {
                        updatePayroll('monthlyGrossSalary', 0)
                      }
                    }}
                    {...lk('payroll.salaryType')}
                  />
                )}
              </div>
              <div className="hr-form-row-2">
                <Input
                  label="Designation"
                  required={!isAdminMode}
                  value={form.employment.designation}
                  onChange={value => updateEmployment('designation', value)}
                  {...lk('employment.designation')}
                />
                {(() => {
                  const departmentOptions = getDepartmentOptions(
                    users,
                    form.employment.department
                  )
                  return (
                    <>
                      <Field
                        label="Department"
                        required={!isAdminMode}
                        {...lk('employment.department')}
                      >
                        <select
                          value={customDepartmentMode ? 'Other' : form.employment.department}
                          disabled={isLocked('employment.department')}
                          required={!isAdminMode && !customDepartmentMode}
                          onChange={e => {
                            const value = e.target.value
                            if (value === 'Other') {
                              setCustomDepartmentMode(true)
                              updateEmployment('department', '')
                            } else {
                              setCustomDepartmentMode(false)
                              updateEmployment('department', value)
                            }
                          }}
                        >
                          <option value="">Select Department</option>
                          {departmentOptions.map(item => (
                            <option key={item} value={item}>{item}</option>
                          ))}
                        </select>
                      </Field>
                      {customDepartmentMode && (
                        <Input
                          label="Custom Department Name"
                          required={!isAdminMode}
                          value={form.employment.department}
                          onChange={value => updateEmployment('department', value)}
                          placeholder="Enter department name"
                          {...lk('employment.department')}
                        />
                      )}
                    </>
                  )
                })()}
              </div>
              <div className="hr-form-row-3">
                <Input
                  label="Date of Joining"
                  required={!isAdminMode}
                  type="date"
                  value={form.employment.joiningDate}
                  onChange={handleJoiningDate}
                  {...lk('employment.joiningDate')}
                />
                <Input
                  label="Probation Duration (Months)"
                  type="number"
                  value={6}
                  readOnly
                />
                <Input
                  label="Probation End Date"
                  type="date"
                  value={form.employment.probationEndDate}
                  onChange={value => updateEmployment('probationEndDate', value)}
                  readOnly
                  {...lk('employment.probationEndDate')}
                />
              </div>
              <div className="hr-form-row-3">
                <Field label="Reporting Manager" {...lk('employment.reportingManager')}>
                  <select disabled={isLocked('employment.reportingManager')} value={form.employment.reportingManager} onChange={e => updateEmployment('reportingManager', e.target.value)}>
                    <option value="">Select manager</option>
                    {managerOptions}
                  </select>
                </Field>
                <Field label="Functional Manager" {...lk('employment.functionalManager')}>
                  <select disabled={isLocked('employment.functionalManager')} value={form.employment.functionalManager} onChange={e => updateEmployment('functionalManager', e.target.value)}>
                    <option value="">Select manager</option>
                    {managerOptions}
                  </select>
                </Field>
                <Input
                  label="Work Location"
                  value={form.employment.workLocation}
                  onChange={value => updateEmployment('workLocation', value)}
                  readOnly
                  {...lk('employment.workLocation')}
                />
              </div>
            </Section>
            <Section title="03 · Roles & Responsibilities" icon={ClipboardList}>
              <div className="hr-form-row-2">
                <ArrayEditor
                  label="KRAs"
                  value={form.responsibilities.keyResponsibilities}
                  onChange={value => updateArraySection('responsibilities', 'keyResponsibilities', value)}
                  {...lk('responsibilities.keyResponsibilities')}
                />
                <ArrayEditor
                  label="KPIs"
                  value={form.responsibilities.kpis}
                  onChange={value => updateArraySection('responsibilities', 'kpis', value)}
                  {...lk('responsibilities.kpis')}
                />
              </div>
              <MultiSelect
                label="Skills"
                options={skillsList}
                value={form.responsibilities.skills}
                onChange={value => updateResponsibilities('skills', value)}
                {...lk('responsibilities.skills')}
              />
              <MultiSelect
                label="Software & Tools"
                options={toolsList}
                value={form.responsibilities.softwareTools}
                onChange={value => updateResponsibilities('softwareTools', value)}
                {...lk('responsibilities.softwareTools')}
              />
              <BrandMultiSelect
                label="Assigned Brands / Accounts"
                max={isClientServicingDept(form.employment.department) ? MAX_CS_BRANDS : null}
                options={availableBrands.map(brand => brand.name)}
                value={form.responsibilities.assignedBrands}
                onChange={value => updateResponsibilities('assignedBrands', value)}
                {...lk('responsibilities.assignedBrands')}
              />
            </Section>
            <Section title="04 · Payroll & Compensation" icon={Wallet}>
              <Select
                label="Salary Type"
                value={form.payroll.salaryType}
                options={['Monthly Fixed Salary', 'Stipend', 'Unpaid']}
                onChange={value => {
                  updatePayroll('salaryType', value)
                  if (value === 'Unpaid') {
                    updatePayroll('monthlyGrossSalary', 0)
                  }
                }}
                {...lk('payroll.salaryType')}
              />
              {form.payroll.salaryType !== 'Unpaid' && (
                <>
                  <Input
                    label="Total Gross Salary (₹)"
                    type="number"
                    value={form.payroll.monthlyGrossSalary}
                    onChange={value => updatePayroll('monthlyGrossSalary', value)}
                    placeholder="Enter total monthly gross salary"
                    {...lk('payroll.monthlyGrossSalary')}
                    error={validationErrors['payroll.monthlyGrossSalary']}
                    validationKey="payroll.monthlyGrossSalary"
                    onErrorClear={clearValidationError}
                  />
                  <div className="hr-salary-table-wrap">
                    <h4>Salary Structure</h4>
                    <table className="hr-salary-table">
                      <thead>
                        <tr>
                          <th>Details</th>
                          <th>Monthly</th>
                          <th>Annually</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Basic Salary</td>
                          <td>{formatSalary(basicSalary)}</td>
                          <td>{formatSalary(basicSalary * 12)}</td>
                        </tr>
                        <tr>
                          <td>HRA</td>
                          <td>{formatSalary(hra)}</td>
                          <td>{formatSalary(hra * 12)}</td>
                        </tr>
                        <tr>
                          <td>Special Allowance</td>
                          <td>{formatSalary(specialAllowance)}</td>
                          <td>{formatSalary(specialAllowance * 12)}</td>
                        </tr>
                        <tr className="hr-salary-total">
                          <td>Gross Salary</td>
                          <td>{formatSalary(grossSalary)}</td>
                          <td>{formatSalary(annualGross)}</td>
                        </tr>
                        <tr>
                          <td>Less: Professional Tax (PT)</td>
                          <td>{formatSalary(professionalTax)}</td>
                          <td>{formatSalary(annualPT)}</td>
                        </tr>
                        <tr className="hr-salary-net">
                          <td>Net Salary</td>
                          <td>{formatSalary(monthlyNet)}</td>
                          <td>{formatSalary(annualNet)}</td>
                        </tr>
                      </tbody>
                    </table>
                    <small>
                      Annual PT includes 11 regular months and February PT of ₹300,
                      wherever PT is applicable.
                    </small>
                  </div>
                </>
              )}
            </div>
            <div className="hr-form-row-2">
              {(() => {
                const departmentOptions = getDepartmentOptions(
                  users,
                  form.employment.department
                )
                return (
                  <>
                    <Field
                      label="Department"
                      required={!isAdminMode}
                      {...lk('employment.department')}
                    >
                      <select
                        value={customDepartmentMode ? 'Other' : form.employment.department}
                        disabled={isLocked('employment.department')}
                        required={!isAdminMode && !customDepartmentMode}
                        onChange={e => {
                          const value = e.target.value
                          if (!isManager(form.employment) && !isLocked('employment.reportingManager')) updateEmployment('reportingManager', '')
                          // A designation from the old department's list does not carry over.
                          if (designationsFor(form.employment.department).includes(form.employment.designation)) {
                            updateEmployment('designation', '')
                          }
                          if (value === 'Other') {
                            setCustomDepartmentMode(true)
                            updateEmployment('department', '')
                          } else {
                            setCustomDepartmentMode(false)
                            updateEmployment('department', value)
                          }
                        }}
                      >
                        <option value="">Select Department</option>
                        {departmentOptions.map(item => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </Field>
                    {customDepartmentMode && (
                      <Input
                        label="Custom Department Name"
                        required={!isAdminMode}
                        value={form.employment.department}
                        onChange={value => updateEmployment('department', value)}
                        placeholder="Enter department name"
                        {...lk('employment.department')}
                      />
                    )}
                  </>
                )
              })()}
              {(() => {
                const current = form.employment.designation
                const presets = designationsFor(form.employment.department)
                const custom = customDesignationMode || (current && !presets.includes(current))
                return (
                  <>
                    <Field
                      label="Designation"
                      required={!isAdminMode}
                      {...lk('employment.designation')}
                    >
                      <select
                        value={custom ? 'Other' : current}
                        disabled={isLocked('employment.designation')}
                        required={!isAdminMode && !custom}
                        onChange={e => {
                          const value = e.target.value
                          setCustomDesignationMode(value === 'Other')
                          updateEmployment('designation', value === 'Other' ? '' : value)
                        }}
                      >
                        <option value="">{form.employment.department ? 'Select Designation' : 'Select a department first'}</option>
                        {presets.map(item => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                        <option value="Other">Other</option>
                      </select>
                    </Field>
                    {custom && (
                      <Input
                        label="Custom Designation"
                        required={!isAdminMode}
                        value={current}
                        onChange={value => {
                          setCustomDesignationMode(true)
                          updateEmployment('designation', value)
                        }}
                        placeholder="Enter designation"
                        {...lk('employment.designation')}
                      />
                    )}
                  </>
                )
              })()}
            </div>
            <div className="hr-form-row-3">
              <Input
                label="Salary Revision Date"
                type="date"
                value={form.payroll.salaryRevisionDate}
                onChange={value => updatePayroll('salaryRevisionDate', value)}
                {...lk('payroll.salaryRevisionDate')}
              />
              <Input
                label="Next Appraisal Date"
                type="date"
                value={form.payroll.nextAppraisalDate}
                onChange={value => updatePayroll('nextAppraisalDate', value)}
                {...lk('payroll.nextAppraisalDate')}
              />
              <Textarea
                label="Incentive Structure"
                value={form.payroll.incentiveStructure}
                onChange={value => updatePayroll('incentiveStructure', value)}
                {...lk('payroll.incentiveStructure')}
              />
            </Section>
            <Section title="05 · Statutory & Banking Details" icon={Wallet}>
              <Input label="PAN Number" value={form.statutory.pan} onChange={value => updateStatutory('pan', value.toUpperCase())} {...lk('statutory.pan')}
                error={validationErrors['statutory.pan']}
                validationKey="statutory.pan"
                onErrorClear={clearValidationError} />
              <Input
                label="Aadhaar No."
                type="text"
                maxLength={12}
                value={form.statutory.aadhaar}
                onChange={value =>
                  updateStatutory('aadhaar', onlyDigits(value).slice(0, 12))
                }
                {...lk('statutory.aadhaar')}
                error={validationErrors['statutory.aadhaar']}
                validationKey="statutory.aadhaar"
                onErrorClear={clearValidationError}
              />
              <Input label="Bank Account Holder" value={form.statutory.bankAccountHolder} onChange={value => updateStatutory('bankAccountHolder', value)} {...lk('statutory.bankAccountHolder')} />
              <Input label="Bank Name" value={form.statutory.bankName} onChange={value => updateStatutory('bankName', value)} {...lk('statutory.bankName')} />
              <Input
                label="Bank Account Number"
                type="text"
                maxLength={18}
                value={form.statutory.accountNumber}
                onChange={value =>
                  updateStatutory('accountNumber', onlyDigits(value).slice(0, 18))
                }
                {...lk('statutory.accountNumber')}
                error={validationErrors['statutory.accountNumber']}
                validationKey="statutory.accountNumber"
                onErrorClear={clearValidationError}
              />
            </div>
            <div className="hr-form-row-3">
              <Field label="Reporting Manager" {...lk('employment.reportingManager')}>
                <select disabled={isLocked('employment.reportingManager')} value={form.employment.reportingManager} onChange={e => updateEmployment('reportingManager', e.target.value)}>
                  <option value="">
                    {reportingOptions.length ? 'Select manager' : department ? `No ${department} Manager found` : 'Select a department first'}
                  </option>
                  {reportingOptions.map(item => (
                    <option key={getId(item)} value={getId(item)}>{item.name}{item.employeeId ? ` (${item.employeeId})` : ''}</option>
                  ))}
                  {savedOutsider && (
                    <option value={savedManagerId}>{savedOutsider.name} (current, not this department’s manager)</option>
                  )}
                </select>
              <Input label="IFSC Code" value={form.statutory.ifsc} onChange={value => updateStatutory('ifsc', value.toUpperCase())} {...lk('statutory.ifsc')} error={validationErrors['statutory.ifsc']} validationKey="statutory.ifsc" onErrorClear={clearValidationError} />
              <Input
                label="Branch Name"
                value={form.statutory.branchName}
                onChange={value => updateStatutory('branchName', value)}
                {...lk('statutory.branchName')}
              />
              <Field label="Cancelled Cheque / Bank Proof" trail={trailFor('statutory.bankProof')}>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={e => handleBankProofUpload(e.target.files?.[0])} />
                {form.statutory.bankProof?.name && <small>{form.statutory.bankProof.name}</small>}
              </Field>
            </Section>
            <Section title="06 · Employee Documents" icon={FileText}>
              {documentTypes.map(category => {
                const multipleAllowed = multipleDocumentCategories.includes(category)
                const docs = form.documents.filter(item => item.category === category)
                const uploadButton = (label, key) => (
                  <div className="hr-document-add-wrap" key={key}>
                    <button
                      type="button"
                      className="hr-document-add"
                      onClick={e => e.currentTarget.parentElement.querySelector('input[type="file"]').click()}
                    >
                      <Plus size={16} />
                      <span>{label}</span>
                    </button>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      hidden
                      onChange={async e => {
                        const file = e.target.files?.[0]
                        if (file) await handleDocumentUpload(category, file)
                        e.target.value = ''
                      }}
                    />
                  </div>
                )
                return (
                  <Field label={category} key={category}>
                    <div className="hr-document-upload">
                      {docs.length === 0 && uploadButton('Upload Document', 'initial')}
                      {docs.map((doc, index) => (
                        <div
                          className="hr-document-file-row"
                          key={doc.publicId || doc.url || `${category}-${index}`}
                        >
                          <div className="hr-document-file-info">
                            <FileText size={16} />
                            <div>
                              <small className="hr-document-file-name">{doc.name}</small>
                              <small className="hr-uploaded-file">
                                Uploaded: {doc.uploadedBy || 'Unknown'}
                                {doc.uploadedByRole ? ` (${doc.uploadedByRole})` : ''}
                                {' · '}{formatStamp(doc.uploadedAt)}
                              </small>
                            </div>
                          </div>
                          <div className="hr-document-file-actions">
                            {multipleAllowed && index === docs.length - 1 &&
                              uploadButton('Add PDF', `add-${index}`)}
                            <button
                              type="button"
                              className="hr-document-remove"
                              onClick={() => handleDocumentRemove(category, index)}
                              title="Remove document"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {!multipleAllowed && docs.length > 0 &&
                        uploadButton('Replace Document', 'replace')}
                      <small>
                        {multipleAllowed
                          ? 'You can add multiple PDF files one by one.'
                          : 'Only one PDF document is allowed.'}
                      </small>
                    </div>
                  </Field>
                )
              })}
              <Select label="Background Verification" value={form.verification.status} options={['Pending', 'In Progress', 'Verify +', 'Verified -']} onChange={value => updateVerification('status', value)} {...lk('verification.status')} />
              <Field label="Verified By">
                <select value={form.verification.verifiedBy || ''} onChange={e => updateVerification('verifiedBy', e.target.value)}>
                  <option value="">Select verifier</option>
                  {managerOptions}
                </select>
              </Field>
              <Input
                label="Work Location"
                value={form.employment.workLocation}
                onChange={value => updateEmployment('workLocation', value)}
                readOnly
                {...lk('employment.workLocation')}
              />
            </div>
          </Section>
          <Section title="03 · Roles & Responsibilities" icon={ClipboardList}>
            <div className="hr-form-row-2">
              <ArrayEditor
                label="KRAs"
                value={form.responsibilities.keyResponsibilities}
                onChange={value => updateArraySection('responsibilities', 'keyResponsibilities', value)}
                {...lk('responsibilities.keyResponsibilities')}
              />
              <ArrayEditor
                label="KPIs"
                value={form.responsibilities.kpis}
                onChange={value => updateArraySection('responsibilities', 'kpis', value)}
                {...lk('responsibilities.kpis')}
              />
            </div>
            <MultiSelect
              label="Skills"
              options={skillsList}
              value={form.responsibilities.skills}
              onChange={value => updateResponsibilities('skills', value)}
              {...lk('responsibilities.skills')}
            />
            <MultiSelect
              label="Software & Tools"
              options={toolsList}
              value={form.responsibilities.softwareTools}
              onChange={value => updateResponsibilities('softwareTools', value)}
              {...lk('responsibilities.softwareTools')}
            />
            <p className="muted">Brands are assigned from the Brands section in the admin panel.</p>
          </Section>
          <Section title="04 · Payroll & Compensation" icon={Wallet}>
            <Select
              label="Salary Type"
              value={form.payroll.salaryType}
              options={['Monthly Fixed Salary', 'Stipend', 'Unpaid']}
              onChange={value => {
                updatePayroll('salaryType', value)
                if (value === 'Unpaid') {
                  updatePayroll('monthlyGrossSalary', 0)
                }
              }}
              {...lk('payroll.salaryType')}
            />
            {form.payroll.salaryType !== 'Unpaid' && (
              <>
                <Input
                  label="Total Gross Salary (₹)"
                  type="number"
                  value={form.payroll.monthlyGrossSalary}
                  onChange={value => updatePayroll('monthlyGrossSalary', value)}
                  placeholder="Enter total monthly gross salary"
                  {...lk('payroll.monthlyGrossSalary')}
                  error={validationErrors['payroll.monthlyGrossSalary']}
                  validationKey="payroll.monthlyGrossSalary"
                  onErrorClear={clearValidationError}
                />
                <div className="hr-salary-table-wrap">
                  <h4>Salary Structure</h4>
                  <table className="hr-salary-table">
                    <thead>
                      <tr>
                        <th>Details</th>
                        <th>Monthly</th>
                        <th>Annually</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Basic Salary</td>
                        <td>{formatSalary(basicSalary)}</td>
                        <td>{formatSalary(basicSalary * 12)}</td>
                      </tr>
                      <tr>
                        <td>HRA</td>
                        <td>{formatSalary(hra)}</td>
                        <td>{formatSalary(hra * 12)}</td>
                      </tr>
                      <tr>
                        <td>Special Allowance</td>
                        <td>{formatSalary(specialAllowance)}</td>
                        <td>{formatSalary(specialAllowance * 12)}</td>
                      </tr>
                      <tr className="hr-salary-total">
                        <td>Gross Salary</td>
                        <td>{formatSalary(grossSalary)}</td>
                        <td>{formatSalary(annualGross)}</td>
                      </tr>
                      <tr>
                        <td>Less: Professional Tax (PT)</td>
                        <td>{formatSalary(professionalTax)}</td>
                        <td>{formatSalary(annualPT)}</td>
                      </tr>
                      <tr className="hr-salary-net">
                        <td>Net Salary</td>
                        <td>{formatSalary(monthlyNet)}</td>
                        <td>{formatSalary(annualNet)}</td>
                      </tr>
                    </tbody>
                  </table>
                  <small>
                    Annual PT includes 11 regular months and February PT of ₹300,
                    wherever PT is applicable.
                  </small>
                </div>
              </>
            )}
            <Input
              label="Salary Revision Date"
              type="date"
              value={form.payroll.salaryRevisionDate}
              onChange={value => updatePayroll('salaryRevisionDate', value)}
              {...lk('payroll.salaryRevisionDate')}
            />
            <Input
              label="Next Appraisal Date"
              type="date"
              value={form.payroll.nextAppraisalDate}
              onChange={value => updatePayroll('nextAppraisalDate', value)}
              {...lk('payroll.nextAppraisalDate')}
            />
            <Textarea
              label="Incentive Structure"
              value={form.payroll.incentiveStructure}
              onChange={value => updatePayroll('incentiveStructure', value)}
              {...lk('payroll.incentiveStructure')}
            />
          </Section>
          <Section title="05 · Statutory & Banking Details" icon={Wallet}>
            <Input label="PAN Number" value={form.statutory.pan} onChange={value => updateStatutory('pan', value.toUpperCase())} {...lk('statutory.pan')}
              error={validationErrors['statutory.pan']}
              validationKey="statutory.pan"
              onErrorClear={clearValidationError} />
            <Input
              label="Aadhaar No."
              type="text"
              maxLength={12}
              value={form.statutory.aadhaar}
              onChange={value =>
                updateStatutory('aadhaar', onlyDigits(value).slice(0, 12))
              }
              {...lk('statutory.aadhaar')}
              error={validationErrors['statutory.aadhaar']}
              validationKey="statutory.aadhaar"
              onErrorClear={clearValidationError}
            />
            <Input label="Bank Account Holder" value={form.statutory.bankAccountHolder} onChange={value => updateStatutory('bankAccountHolder', value)} {...lk('statutory.bankAccountHolder')} />
            <Input label="Bank Name" value={form.statutory.bankName} onChange={value => updateStatutory('bankName', value)} {...lk('statutory.bankName')} />
            <Input
              label="Bank Account Number"
              type="text"
              maxLength={18}
              value={form.statutory.accountNumber}
              onChange={value =>
                updateStatutory('accountNumber', onlyDigits(value).slice(0, 18))
              }
              {...lk('statutory.accountNumber')}
              error={validationErrors['statutory.accountNumber']}
              validationKey="statutory.accountNumber"
              onErrorClear={clearValidationError}
            />
            <Input label="IFSC Code" value={form.statutory.ifsc} onChange={value => updateStatutory('ifsc', value.toUpperCase())} {...lk('statutory.ifsc')} error={validationErrors['statutory.ifsc']} validationKey="statutory.ifsc" onErrorClear={clearValidationError} />
            <Input
              label="Branch Name"
              value={form.statutory.branchName}
              onChange={value => updateStatutory('branchName', value)}
              {...lk('statutory.branchName')}
            />
            <Field label="Cancelled Cheque / Bank Proof" trail={trailFor('statutory.bankProof')}>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={e => handleBankProofUpload(e.target.files?.[0])} />
              {form.statutory.bankProof?.name && <small>{form.statutory.bankProof.name}</small>}
            </Field>
          </Section>
          <Section title="06 · Employee Documents" icon={FileText}>
            {documentTypes.map(category => {
              const multipleAllowed = multipleDocumentCategories.includes(category)
              const docs = form.documents.filter(item => item.category === category)
              const uploadButton = (label, key) => (
                <div className="hr-document-add-wrap" key={key}>
                  <button
                    type="button"
                    className="hr-document-add"
                    onClick={e => e.currentTarget.parentElement.querySelector('input[type="file"]').click()}
                  >
                    <Plus size={16} />
                    <span>{label}</span>
                  </button>
              <Input label="Verification Date" type="date" value={form.verification.verificationDate} onChange={value => updateVerification('verificationDate', value)} {...lk('verification.verificationDate')} />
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
                      {!(isEdit && index < originalAssetCount) && (
                        <button type="button" onClick={() => removeAsset(index)}><Trash2 size={16} /></button>
                      )}
                    </div>
                    <div className="hr-form-grid">
                      <Select label="Asset Type" value={asset.assetType} options={assetTypes} onChange={value => updateAsset(index, 'assetType', value)} {...lkAsset(index, 'assetType')} />
                      <Input label="Asset Name" value={asset.asset} onChange={value => updateAsset(index, 'asset', value)} {...lkAsset(index, 'asset')} />
                      <Input label="Brand" value={asset.brand} onChange={value => updateAsset(index, 'brand', value)} {...lkAsset(index, 'brand')} />
                      <Input label="Model" value={asset.model} onChange={value => updateAsset(index, 'model', value)} {...lkAsset(index, 'model')} />
                      <Input label="Serial Number" value={asset.serialNumber} onChange={value => updateAsset(index, 'serialNumber', value)} {...lkAsset(index, 'serialNumber')} />
                      <Input label="Asset ID" value={asset.assetId} onChange={value => updateAsset(index, 'assetId', value)} {...lkAsset(index, 'assetId')} />
                      <Input label="Issue Date" type="date" value={asset.issueDate} onChange={value => updateAsset(index, 'issueDate', value)} {...lkAsset(index, 'issueDate')} />
                      <Input label="Return Date" type="date" value={asset.returnDate} onChange={value => updateAsset(index, 'returnDate', value)} {...lkAsset(index, 'returnDate')} />
                      <Select label="Condition" value={asset.condition} options={['New', 'Good', 'Fair', 'Damaged']} onChange={value => updateAsset(index, 'condition', value)} {...lkAsset(index, 'condition')} />
                      <Select label="Ownership Type" value={asset.ownershipType || 'Company Owned'} options={['Company Owned', 'Rented']} onChange={value => updateAsset(index, 'ownershipType', value)} {...lkAsset(index, 'ownershipType')} />
                      <Input label="CTC / Asset Cost (₹)" type="number" value={asset.ctcAmount} onChange={value => updateAsset(index, 'ctcAmount', value)} {...lkAsset(index, 'ctcAmount')} placeholder="Enter asset cost" />
                      {asset.ownershipType === 'Rented' && (
                        <>
                          <Input label="Basic Rent (₹)" type="number" value={asset.basicRent} onChange={value => updateAsset(index, 'basicRent', value)} {...lkAsset(index, 'basicRent')} placeholder="Rent excluding GST" />
                          <Input label="GST Amount (₹)" type="number" value={asset.gstAmount} onChange={value => updateAsset(index, 'gstAmount', value)} {...lkAsset(index, 'gstAmount')} placeholder="Enter GST amount" />
                          <Input label="Total Rent Amount (₹)" type="number" value={(Number(asset.basicRent) || 0) + (Number(asset.gstAmount) || 0)} readOnly />
                        </>
                      )}
                      <Field label="Asset Image">
                        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handleAssetImageUpload(index, e.target.files?.[0])} />
                        {asset.assetImage?.url && (
                          <div className="hr-upload-control">
                            <img src={asset.assetImage.url} alt="Asset" className="hr-avatar-preview" />
                            <small>{asset.assetImage.name}</small>
                          </div>
                        )}
                      </Field>
                      {asset.assetType === 'SIM Card' && (
                        <>
                          <Select label="SIM Type" value={asset.simType} options={['Prepaid', 'Postpaid']} onChange={value => updateAsset(index, 'simType', value)} />
                          <Input label="Telecom Provider" value={asset.telecomProvider} onChange={value => updateAsset(index, 'telecomProvider', value)} placeholder="Jio, Airtel, Vi, BSNL" />
                          <Input
                            label="SIM Contact Number"
                            type="tel"
                            maxLength={10}
                            value={asset.simContactNumber}
                            onChange={value =>
                              updateAsset(index, 'simContactNumber', onlyDigits(value).slice(0, 10))
                            }
                            placeholder="Enter 10-digit SIM mobile number"
                          />
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <Field label="Official Email Address" {...lk('systemAccess.officialEmail')}>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={(form.systemAccess.officialEmail || '').replace(/@getunstoppable\.co\.in$/i, '')}
                    onChange={e => {
                      const username = e.target.value.replace(/@.*/, '').trim()
                      updateSystemAccess('officialEmail', username ? `${username}@getunstoppable.co.in` : '')
                    }}
                    placeholder="Enter username"
                    readOnly={isLocked('systemAccess.officialEmail')}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <span style={{ whiteSpace: 'nowrap', padding: '0 10px' }}>
                    @getunstoppable.co.in
                  </span>
                </div>
              </Field>
              <div className="hr-ai-access-block">
                <div className="hr-ai-access-heading">
                  <strong>AI Access</strong>
                </div>
                <div className="hr-form-row-2">
                  <Input
                    label="AI Name"
                    value={form.responsibilities?.aiAccess?.aiName || ''}
                    onChange={value => updateAiAccess('aiName', value)}
                    placeholder="Enter AI name"
                    {...lk('responsibilities.aiAccess.aiName')}
                  />
                  <Input
                    label="Purpose"
                    value={form.responsibilities?.aiAccess?.purpose || ''}
                    onChange={value => updateAiAccess('purpose', value)}
                    placeholder="Enter purpose"
                    {...lk('responsibilities.aiAccess.purpose')}
                  />
                </div>
              </div>
            </Section>
            <Section title="09 · HR Notes & Recruitment" icon={ClipboardList}>
              <Select label="Recruitment Source" value={form.hrNotes.recruitmentSource} options={['LinkedIn', 'Naukri', 'Referral', 'Instagram', 'Website', 'Consultant', 'Indeed', 'Other']} onChange={value => updateHrNotes('recruitmentSource', value)} {...lk('hrNotes.recruitmentSource')} />
              <Field label="Interviewer" {...lk('hrNotes.interviewer')}>
                <select disabled={isLocked('hrNotes.interviewer')} value={form.hrNotes.interviewer || ''} onChange={e => updateHrNotes('interviewer', e.target.value)}>
                  <option value="">Select interviewer</option>
                  {managerOptions}
                </select>
              </Field>
              <Input label="Offer Date" type="date" value={form.hrNotes.offerDate} onChange={value => updateHrNotes('offerDate', value)} {...lk('hrNotes.offerDate')} />
              <Input label="Acceptance Date" type="date" value={form.hrNotes.acceptanceDate} onChange={value => updateHrNotes('acceptanceDate', value)} {...lk('hrNotes.acceptanceDate')} />
              <Input label="Previous Designation" value={form.employment.previousDesignation || ''} onChange={value => update('employment', 'previousDesignation', value)} placeholder="Enter previous designation" {...lk('employment.previousDesignation')} />
              <Input label="Previous Experience (Years)" type="number" value={form.hrNotes.previousExperienceYears} onChange={value => updateHrNotes('previousExperienceYears', value)} {...lk('hrNotes.previousExperienceYears')}
                error={validationErrors['hrNotes.previousExperienceYears']}
                validationKey="hrNotes.previousExperienceYears"
                onErrorClear={clearValidationError} />
              <Input label="Previous CTC (₹)" type="number" value={form.hrNotes.previousCTC} onChange={value => updateHrNotes('previousCTC', value)} {...lk('hrNotes.previousCTC')}
                error={validationErrors['hrNotes.previousCTC']}
                validationKey="hrNotes.previousCTC"
                onErrorClear={clearValidationError} />
              <Textarea label="Reason to leave previous job" value={form.hrNotes.internalRemarks} onChange={value => updateHrNotes('internalRemarks', value)} {...lk('hrNotes.internalRemarks')} />
              <Textarea label="HR Notes" value={form.hrNotes.notes} onChange={value => updateHrNotes('notes', value)} {...lk('hrNotes.notes')} />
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
