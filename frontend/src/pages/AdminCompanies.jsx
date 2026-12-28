{/*AdminCompanies.jsx */ }
import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import axios from 'axios'
import { TriangleAlert, Building2, CircleCheck, FolderKanban, Flame, ImagePlus, CirclePause, Target, UserX, Mail, Pencil, Plus, Search, Trash2, X, ChevronDown, ChevronUp, BriefcaseBusiness, FileText, Receipt, Users, ShieldCheck, FolderOpen, Globe, Save } from 'lucide-react'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/adminextra.css'
import CompanyTasks from '../components/CompanyTasks'
import AssignPeopleModal from '../components/AssignPeopleModal'
import StatCard from '../components/StatCard'
import { daysRemaining } from '../data/dashboardData'
import '../styles/companytasks.css'
const api = { withCredentials: true }
const MAX_LOGO = 1024 * 1024
const errMsg = (err, fallback = 'Something went wrong. Is the server running?') => err.response?.data?.message || fallback
const initialsOf = (name = '') => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || 'C'
const industries = ['Advertising & Marketing', 'Automotive', 'Banking & Finance', 'Beauty & Cosmetics', 'Education', 'Entertainment & Media', 'Fashion & Lifestyle', 'FMCG', 'Food & Beverage', 'Healthcare & Pharma', 'Hospitality & Travel', 'IT & Technology', 'Real Estate & Construction', 'Retail & E-commerce', 'Telecommunications', 'Other']
const sectors = {
  'Advertising & Marketing': ['Agency', 'Digital Marketing', 'Brand Consulting', 'Media'],
  Automotive: ['Cars', 'Two Wheeler', 'EV', 'Auto Components'],
  'Banking & Finance': ['Banking', 'Insurance', 'Fintech', 'Investment'],
  'Beauty & Cosmetics': ['Skincare', 'Haircare', 'Cosmetics', 'Personal Care'],
  Education: ['School', 'College', 'EdTech', 'Coaching'],
  'Entertainment & Media': ['Film', 'OTT', 'Music', 'Publishing'],
  'Fashion & Lifestyle': ['Apparel', 'Footwear', 'Accessories', 'Lifestyle'],
  FMCG: ['Food', 'Beverages', 'Home Care', 'Personal Care'],
  'Food & Beverage': ['Restaurant', 'Cafe', 'Packaged Food', 'Beverages'],
  Healthcare: ['Hospital', 'Clinic', 'Medical'],
  'Healthcare & Pharma': ['Hospital', 'Clinic', 'Pharma', 'Medical Devices'],
  'Hospitality & Travel': ['Hotel', 'Travel', 'Tourism', 'Resort'],
  'IT & Technology': ['Software', 'SaaS', 'Hardware', 'AI & Tech'],
  'Real Estate & Construction': ['Residential', 'Commercial', 'Infrastructure'],
  'Retail & E-commerce': ['Retail', 'Marketplace', 'D2C'],
  Telecommunications: ['Telecom', 'Internet', 'Networking'],
  Other: ['Other']
}
const retainerServices = [
  'Social Media Management',
  'Creative Production & Design',
  'Performance Marketing',
  'SEO & AEO',
  'Email Marketing',
  'WhatsApp Marketing',
  'Content Strategy & Copywriting',
  'Online Reputation Management (ORM)',
  'Website Management',
  'Community Management',
  'Digital Analytics & Reporting'
]
const projectServices = [
  'Short Films',
  'Videos / AV',
  'Outdoor',
  'Print',
  'Influencer Marketing',
  'Innovations',
  'Releasing',
  'PR',
  'Site Branding',
  'Renders & Walkthrough',
  'Brand Identity & Stationery',
  'Logo Design',
  'Brand Strategy & Positioning',
  'Exhibition & Events',
  'Website Development',
  'Campaign Concept & Execution',
  'Photography & Videography',
  'On-ground Activations',
  'Other Custom Projects'
]
const platforms = ['Instagram', 'Facebook', 'LinkedIn', 'YouTube', 'X', 'Pinterest', 'Threads', 'Google', 'Website', 'Other']
const deliverables = ['Static Posts', 'Reels', 'Carousels', 'Stories', 'Blogs', 'Long-form Videos', 'Shorts', 'Banners', 'Thumbnails']
const serviceFields = {
  'Social Media Management': ['Platforms', 'Monthly Static Posts', 'Monthly Reels', 'Monthly Carousels', 'Monthly Stories', 'Monthly Blogs', 'Monthly Long-form Videos', 'Monthly Shorts', 'Monthly Banners', 'Monthly Thumbnails', 'Community Management Included', 'Remarks'],
  'Creative Production & Design': ['Platforms', 'Monthly Static Posts', 'Monthly Reels', 'Monthly Carousels', 'Monthly Stories', 'Monthly Banners', 'Monthly Thumbnails', 'Video Editing', 'Photography Included', 'Remarks'],
  'Performance Marketing': ['Platforms', 'Monthly Ad Creatives', 'Media Spend', 'Media Spend Responsibility', 'Objectives', 'Target Geography', 'Performance Target', 'Target CPL', 'Remarks'],
  'SEO & AEO': ['SEO Audit', 'Keyword Research', 'On-page SEO', 'Off-page SEO', 'Technical SEO', 'Local SEO', 'AEO', 'Monthly Blogs', 'Monthly Keywords', 'Remarks'],
  'Email Marketing': ['Monthly Campaigns', 'Monthly Templates', 'Automation', 'Platform', 'Remarks'],
  'WhatsApp Marketing': ['Monthly Campaigns', 'Monthly Creatives', 'Automation', 'Platform', 'Remarks'],
  'Content Strategy & Copywriting': ['Monthly Content Plans', 'Monthly Captions', 'Monthly Blogs', 'Languages', 'Remarks'],
  'Online Reputation Management (ORM)': ['Platforms', 'Monthly Reviews Managed', 'Response Management', 'Reporting Frequency', 'Remarks'],
  'Website Management': ['Website URL', 'Monthly Pages', 'Monthly Updates', 'Maintenance', 'Hosting Responsibility', 'Remarks'],
  'Community Management': ['Platforms', 'Daily Coverage', 'Response SLA', 'Monthly Engagement Reports', 'Remarks'],
  'Digital Analytics & Reporting': ['Platforms', 'Tracking Setup', 'Dashboard', 'Reporting Frequency', 'Monthly Reports', 'Remarks']
}
const projectFields = {
  'Short Films': ['Film Title', 'Duration', 'Language', 'Concept', 'Script', 'Production', 'Casting', 'Shoot Days', 'Deliverables', 'Deadline', 'Budget', 'Remarks'],
  'Videos / AV': ['Video Type', 'Duration', 'Language', 'Script', 'Shoot', 'Editing', 'Voice Over', 'Deliverables', 'Deadline', 'Budget', 'Remarks'],
  Outdoor: ['Media Type', 'Locations', 'Markets', 'Quantity', 'Dimensions', 'Printing', 'Installation', 'Campaign Duration', 'Budget', 'Remarks'],
  Print: ['Publication', 'Media Type', 'Size', 'Quantity', 'Markets', 'Artwork', 'Printing', 'Deadline', 'Budget', 'Remarks'],
  'Influencer Marketing': ['Platforms', 'Influencer Categories', 'Influencer Count', 'Deliverables', 'Campaign Objective', 'Target Geography', 'Budget', 'Remarks'],
  Innovations: ['Innovation Type', 'Concept', 'Technology', 'Deliverables', 'Timeline', 'Budget', 'Remarks'],
  Releasing: ['Release Type', 'Platforms', 'Release Date', 'Markets', 'Deliverables', 'Budget', 'Remarks'],
  PR: ['PR Objective', 'Media Categories', 'Markets', 'Press Releases', 'Coverage Target', 'Timeline', 'Budget', 'Remarks'],
  'Site Branding': ['Site Name', 'Location', 'Branding Areas', 'Dimensions', 'Material', 'Quantity', 'Installation', 'Timeline', 'Budget', 'Remarks'],
  'Renders & Walkthrough': ['Project Name', 'Render Count', 'Walkthrough Duration', 'Views', 'Resolution', 'Deadline', 'Budget', 'Remarks'],
  'Brand Identity & Stationery': ['Brand Identity Scope', 'Stationery Items', 'Quantity', 'Brand Guidelines', 'Deliverables', 'Timeline', 'Budget', 'Remarks'],
  'Logo Design': ['Logo Variations', 'Concept Routes', 'Revisions', 'Formats', 'Brand Guidelines', 'Timeline', 'Budget', 'Remarks'],
  'Brand Strategy & Positioning': ['Research', 'Brand Purpose', 'Positioning', 'Target Audience', 'Brand Voice', 'Deliverables', 'Timeline', 'Budget', 'Remarks'],
  'Exhibition & Events': ['Event Name', 'Event Type', 'Venue', 'Dates', 'Booth Size', 'Branding', 'Production', 'Guest Count', 'Budget', 'Remarks'],
  'Website Development': ['Website Type', 'Pages', 'CMS', 'Features', 'Domain Responsibility', 'Hosting Responsibility', 'SEO', 'Timeline', 'Budget', 'Remarks'],
  'Campaign Concept & Execution': ['Campaign Name', 'Objective', 'Target Audience', 'Platforms', 'Concept', 'Deliverables', 'Timeline', 'Budget', 'Remarks'],
  'Photography & Videography': ['Shoot Type', 'Location', 'Shoot Days', 'Photo Count', 'Video Count', 'Editing', 'Usage Rights', 'Timeline', 'Budget', 'Remarks'],
  'On-ground Activations': ['Activation Type', 'Locations', 'Markets', 'Dates', 'Duration', 'Manpower', 'Deliverables', 'Budget', 'Remarks'],
  'Other Custom Projects': ['Project Description', 'Scope', 'Deliverables', 'Timeline', 'Budget', 'Remarks']
}
// Keep in step with the department list in components/UserModal.jsx.
const sowDepartments = [
  'Strategy', 'Creative', 'Social Media', 'Performance Marketing', 'Content & Copywriting',
  'Video Production', 'Client Servicing', 'Business Development', 'Operations', 'HR', 'Finance', 'Technology'
]
const emptyContact = { name: '', designation: '', mobile: '', email: '' }
const emptyAccount = () => ({
  accountType: 'Retainer',
  accountName: '',
  status: 'Onboarding',
  services: [],
  projectServices: [],
  serviceDetails: {},
  projectDetails: {},
  agreement: { signingDate: '', startDate: '', endDate: '', number: '', document: '' },
  commercial: { retainerFee: '', feeFrequency: 'Monthly', projectValue: '', billingFrequency: 'Milestone Based', paymentTerms: '', billingTerms: '', milestones: '', additionalCosts: '', notes: '' }
})
const emptyForm = () => ({
  name: '',
  email: '',
  industry: '',
  sector: '',
  website: '',
  accountType: 'Retainer',
  accounts: [emptyAccount()],
  statutoryBilling: { legalEntity: '', gstin: '', pan: '', address: '', state: '', gstCertificate: '', panDocument: '' },
  pocDetails: { primary: { ...emptyContact }, secondary: { ...emptyContact } },
  ownership: { businessDevelopmentOwner: '', accountManager: '', status: 'Active', internalNotes: '' },
  brandAssets: { guidelines: '', logoAssets: '', assetsFolder: '', credentialReference: '', communicationGroup: '', workspace: '' }
})
// Saved brands can have missing or empty nested objects (older records default
// to {}), so fill every level from the blank form before editing.
const fill = (blank, saved) => ({ ...blank, ...(saved || {}) })
const toForm = company => {
  const blank = emptyForm()
  const accounts = company.accounts?.length ? company.accounts : [emptyAccount()]
  return {
    ...fill(blank, company),
    statutoryBilling: fill(blank.statutoryBilling, company.statutoryBilling),
    pocDetails: {
      ...company.pocDetails,
      primary: fill(emptyContact, company.pocDetails?.primary),
      secondary: fill(emptyContact, company.pocDetails?.secondary)
    },
    ownership: fill(blank.ownership, company.ownership),
    brandAssets: fill(blank.brandAssets, company.brandAssets),
    accounts: accounts.map(account => {
      const base = emptyAccount()
      return {
        ...fill(base, account),
        agreement: fill(base.agreement, account.agreement),
        commercial: fill(base.commercial, account.commercial)
      }
    })
  }
}
// ---------- Brand overview badges ----------
// Every brand gets ONE state, checked in this order:
//   Lost        -> Brand Status is Inactive or Archived
//   In Hold     -> it has accounts and at least one is On Hold, none are Active / Onboarding
//   otherwise it is running, and its open tasks (not completed / approved) decide the health:
//   Critical    -> at least one open task is overdue
//   At Risk     -> nothing overdue, but an open task is due within 2 days
//   Healthy     -> everything else (including brands with no open tasks)
// Near Completion is a separate view over running brands: 80% or more of its tasks are completed / approved
// and some work is still open.
const DONE_TASK = ['completed', 'approved']
const LOST_BRAND = ['Inactive', 'Archived']
const RUNNING_ACCOUNT = ['Active', 'Onboarding']

function brandState(company, tasks = []) {
  const brandStatus = company.ownership?.status || 'Active'
  if (LOST_BRAND.includes(brandStatus)) return { state: 'lost', near: false }

  const accounts = company.accounts || []
  const onHold = accounts.some(a => a.status === 'On Hold')
  const running = accounts.some(a => RUNNING_ACCOUNT.includes(a.status))
  if (onHold && !running) return { state: 'hold', near: false }

  const open = tasks.filter(t => !DONE_TASK.includes(t.status))
  const dated = open.filter(t => t.dueDate).map(t => daysRemaining(t.dueDate))
  let state = 'healthy'
  if (dated.some(d => d < 0)) state = 'critical'
  else if (dated.some(d => d <= 2)) state = 'risk'

  const done = tasks.length - open.length
  const near = tasks.length > 0 && open.length > 0 && done / tasks.length >= 0.8
  return { state, near }
}

function brandOverview(companies, tasks) {
  const byBrand = new Map()
  for (const t of tasks) {
    if (!t.company) continue
    if (!byBrand.has(t.company)) byBrand.set(t.company, [])
    byBrand.get(t.company).push(t)
  }
  const states = new Map()
  const stats = { activeBrands: 0, activeProjects: 0, healthy: 0, risk: 0, critical: 0, hold: 0, lost: 0, near: 0 }
  for (const c of companies) {
    const { state, near } = brandState(c, byBrand.get(c.id))
    states.set(c.id, { state, near })
    if ((c.ownership?.status || 'Active') === 'Active') stats.activeBrands += 1
    stats.activeProjects += (c.accounts || []).filter(a => a.accountType === 'Project' && RUNNING_ACCOUNT.includes(a.status)).length
    stats[state] += 1
    if (near) stats.near += 1
  }
  return { stats, states }
}

function Field({ label, value, onChange, type = 'text', options, required = false, placeholder = '', rows = 3, min, step }) {
  return (
    <label className="x-field">
      <span>{label}{required ? ' *' : ''}</span>
      {options ? (
        <select value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}>
          <option value="">Select {label}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : type === 'textarea' ? (
        <textarea value={value ?? ''} onChange={e => onChange(e.target.value)} rows={rows} placeholder={placeholder} />
      ) : (
        <input type={type} value={value ?? ''} onChange={e => onChange(e.target.value)} required={required} placeholder={placeholder} min={min} step={step} />
      )}
    </label>
  )
}
function MultiSelect({ label, options, value = [], onChange }) {
  return (
    <div className="x-field">
      <span>{label}</span>
      <div className="brand-multiselect">
        {options.map(option => (
          <label key={option} className={value.includes(option) ? 'brand-chip selected' : 'brand-chip'}>
            <input type="checkbox" checked={value.includes(option)} onChange={e => onChange(e.target.checked ? [...value, option] : value.filter(x => x !== option))} />
            {option}
          </label>
        ))}
      </div>
    </div>
  )
}
function Section({ number, title, description, icon: Icon, children }) {
  return (
    <section className="brand-section">
      <div className="brand-section-title">
        <span className="brand-section-number">{number}</span>
        <div><h3><Icon size={18} /> {title}</h3>{description && <p>{description}</p>}</div>
      </div>
      <div className="brand-section-content">{children}</div>
    </section>
  )
}
export default function AdminCompanies() {
  const [companies, setCompanies] = useState([])
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm())
  const [logo, setLogo] = useState(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [expandedAccounts, setExpandedAccounts] = useState([0])
  const fileRef = useRef(null)
  const [delTarget, setDelTarget] = useState(null)
  const [assignTarget, setAssignTarget] = useState(null)
  const [delBusy, setDelBusy] = useState(false)
  const [agreementFiles, setAgreementFiles] = useState({})
  const [openToastId, setOpenToastId] = useState(null) // brand whose details are open
  const [tasks, setTasks] = useState([])
  const [filter, setFilter] = useState('ALL')
  const me = useOutletContext()?.me
  useEffect(() => {
    axios.get('/api/admin/companies', api)
      .then(({ data }) => setCompanies(data))
      .catch(err => setError(errMsg(err)))
      .finally(() => setLoading(false))
    axios.get('/api/tasks', api)
      .then(({ data }) => setTasks(Array.isArray(data) ? data : data.tasks || []))
      .catch(() => setTasks([]))
    axios.get('/api/admin/users', api)
      .then(({ data }) => setEmployees(Array.isArray(data) ? data : data.users || []))
      .catch(() => setEmployees([]))
  }, [])
  useEffect(() => {
    if (!logo) return
    const url = URL.createObjectURL(logo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [logo])
  const shownPreview = logo ? preview : removeLogo ? '' : editing?.logo || ''
  const updateRoot = (key, value) =>
    setForm(f => ({ ...f, [key]: value }))
  const updateNested = (section, key, value) =>
    setForm(f => ({
      ...f,
      [section]: { ...f[section], [key]: value }
    }))
  const updateContact = (type, key, value) =>
    setForm(f => ({
      ...f,
      pocDetails: {
        ...f.pocDetails,
        [type]: { ...f.pocDetails[type], [key]: value }
      }
    }))
  const updateAccount = (index, key, value) =>
    setForm(f => ({
      ...f,
      accounts: f.accounts.map((a, i) =>
        i === index ? { ...a, [key]: value } : a
      )
    }))
  const updateAccountNested = (index, section, key, value) =>
    setForm(f => ({
      ...f,
      accounts: f.accounts.map((a, i) =>
        i === index
          ? { ...a, [section]: { ...a[section], [key]: value } }
          : a
      )
    }))
  const updateServiceDetail = (index, service, key, value) =>
    setForm(f => ({
      ...f,
      accounts: f.accounts.map((a, i) =>
        i === index
          ? {
            ...a,
            serviceDetails: {
              ...a.serviceDetails,
              [service]: {
                ...(a.serviceDetails[service] || {}),
                [key]: value
              }
            }
          }
          : a
      )
    }))
  const updateProjectDetail = (index, service, key, value) =>
    setForm(f => ({
      ...f,
      accounts: f.accounts.map((a, i) =>
        i === index
          ? {
            ...a,
            projectDetails: {
              ...a.projectDetails,
              [service]: {
                ...(a.projectDetails[service] || {}),
                [key]: value
              }
            }
          }
          : a
      )
    }))
  const resetForm = () => {
    setAgreementFiles({})
    setFormOpen(false)
    setEditing(null)
    setForm(emptyForm())
    setLogo(null)
    setPreview('')
    setRemoveLogo(false)
    setExpandedAccounts([0])
    if (fileRef.current) fileRef.current.value = ''
  }
  const openNew = () => {
    resetForm()
    setFormOpen(true)
    setError('')
    setNotice('')
  }
  const openEdit = c => {
    resetForm()
    setEditing(c)
    setForm(toForm(c))
    setFormOpen(true)
    setError('')
    setNotice('')
  }
  const pickLogo = e => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Logo must be JPG, PNG or WEBP')
      e.target.value = ''
      return
    }
    if (file.size > MAX_LOGO) {
      setError('Logo must be smaller than 1 MB')
      e.target.value = ''
      return
    }
    setError('')
    setRemoveLogo(false)
    setLogo(file)
  }
  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        ownership: {
          ...form.ownership,
          businessDevelopmentOwner: form.ownership.businessDevelopmentOwner || null,
          accountManager: form.ownership.accountManager || null
        }
      }
      const body = new FormData()
      body.append('data', JSON.stringify(payload))
      Object.entries(agreementFiles).forEach(([index, file]) => {
        if (file) body.append(`agreement_${index}`, file)
      })
      if (logo) body.append('logo', logo)
      if (editing && removeLogo && !logo) body.append('removeLogo', 'true')
      if (editing) {
        const { data } = await axios.patch(`/api/admin/companies/${editing.id}`, body, api)
        setCompanies(list => list.map(c => c.id === data.id ? data : c).sort((a, b) => a.name.localeCompare(b.name)))
        setNotice(`${data.name} was updated.`)
      } else {
        const { data } = await axios.post('/api/admin/companies', body, api)
        setCompanies(list => [...list, data].sort((a, b) => a.name.localeCompare(b.name)))
        setNotice(`${data.name} was added.`)
      }
      resetForm()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }
  const confirmDelete = async () => {
    const c = delTarget
    setDelBusy(true)
    setError('')
    try {
      await axios.delete(`/api/admin/companies/${c.id}`, api)
      setCompanies(list => list.filter(x => x.id !== c.id))
      setNotice(`${c.name} was deleted.`)
    } catch (err) {
      setError(errMsg(err, 'Could not delete company'))
    } finally {
      setDelBusy(false)
      setDelTarget(null)
    }
  }
  const q = query.trim().toLowerCase()
  // Brands that are not live yet: Brand Status is Prospect or Onboarding.
  const upcoming = companies.filter(c => ['Prospect', 'Onboarding'].includes(c.ownership?.status))
  const viewed = companies.find(c => c.id === openToastId) || null
  const { stats, states } = useMemo(() => brandOverview(companies, tasks), [companies, tasks])
  const matchesFilter = c => {
    const st = states.get(c.id)
    switch (filter) {
      case 'STAT:activeBrands': return (c.ownership?.status || 'Active') === 'Active'
      case 'STAT:activeProjects': return (c.accounts || []).some(a => a.accountType === 'Project' && RUNNING_ACCOUNT.includes(a.status))
      case 'STAT:healthy': return st?.state === 'healthy'
      case 'STAT:risk': return st?.state === 'risk'
      case 'STAT:critical': return st?.state === 'critical'
      case 'STAT:hold': return st?.state === 'hold'
      case 'STAT:lost': return st?.state === 'lost'
      case 'STAT:near': return Boolean(st?.near)
      default: return true
    }
  }
  const shown = useMemo(
    () => companies.filter(c => matchesFilter(c) && `${c.name} ${c.email} ${c.industry || ''} ${c.sector || ''}`.toLowerCase().includes(q)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [companies, q, filter, states]
  )
  const overviewCards = [
    { label: 'Active Brands', key: 'STAT:activeBrands', value: stats.activeBrands, icon: Building2, hint: 'Brands with Brand Status Active' },
    { label: 'Active Projects', key: 'STAT:activeProjects', value: stats.activeProjects, icon: FolderKanban, hint: 'Project accounts that are Active or Onboarding' },
    { label: 'Healthy', key: 'STAT:healthy', value: stats.healthy, icon: CircleCheck, hint: 'Running brands with nothing overdue or due within 2 days' },
    { label: 'At Risk', key: 'STAT:risk', value: stats.risk, icon: TriangleAlert, hint: 'Nothing overdue, but a task is due within 2 days' },
    { label: 'Critical', key: 'STAT:critical', value: stats.critical, icon: Flame, hint: 'At least one open task is overdue' },
    { label: 'In Hold', key: 'STAT:hold', value: stats.hold, icon: CirclePause, hint: 'Accounts are On Hold and none are running' },
    { label: 'Lost', key: 'STAT:lost', value: stats.lost, icon: UserX, hint: 'Brand Status is Inactive or Archived' },
    { label: 'Near Completion', key: 'STAT:near', value: stats.near, icon: Target, hint: '80% or more of tasks done, some still open' }
  ]

  return (
    <div className="admin-window au-page brand-management-page">
      <header className="admin-header">
        <div><h1>Brand & Account Management</h1><p className="content__date">Manage brands, accounts, scope of work and commercial details.</p></div>
        <div className="admin-header__right">
          <button type="button" className="btn btn--primary" onClick={openNew}><Plus size={16} /> Add Brand</button>
        </div>
      </header>
      {error && !formOpen && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}
      {formOpen && (
        <div className="modal-overlay">
          <form className="au-form brand-questionnaire brand-modal" role="dialog" aria-modal="true"
            aria-label={editing ? `Edit ${editing.name}` : 'Add brand'} onSubmit={submit}>
            <div className="au-form-head">
              <button type="button" className="icon-btn brand-modal__close" onClick={resetForm} disabled={busy} aria-label="Close"><X size={16} /></button>
              <h3>
                <Building2 size={18} />
                {editing ? `Edit ${editing.name}` : 'Add Brand'}
              </h3>
              <p>Complete the relevant sections. Fields marked * are required.</p>
              <nav className="brand-modal__nav" aria-label="Form sections">
                {['Brand', 'Commercials', 'Billing', 'Ownership', 'Assets'].map((label, i) => (
                  <button key={label} type="button"
                    onClick={e => e.currentTarget.closest('form').querySelectorAll('.brand-section')[i]?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
                    {label}
                  </button>
                ))}
              </nav>
            </div>
            <Section
              number="01"
              title="Brand Information"
              description="Basic brand identity and primary point of contact."
              icon={Building2}
            >
              <div className="au-avatar-pick">
                <div className="ac-logo-preview">
                  {shownPreview
                    ? <img src={shownPreview} alt="Logo preview" />
                    : <span>{initialsOf(form.name)}</span>}
                </div>
                <label className="ac-upload">
                  <ImagePlus size={15} />
                  {shownPreview ? 'Change logo' : 'Upload logo'}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={pickLogo}
                    hidden
                  />
                </label>
                {shownPreview ? (
                  <button
                    type="button"
                    className="ac-link"
                    onClick={() => {
                      setLogo(null)
                      setPreview('')
                      if (editing?.logo) setRemoveLogo(true)
                      if (fileRef.current) fileRef.current.value = ''
                    }}
                  >
                    Remove logo
                  </button>
                ) : (
                  <small>JPG, PNG or WEBP · max 1 MB</small>
                )}
              </div>
              <div className="brand-grid">
                <Field
                  label="Brand Name"
                  value={form.name}
                  onChange={v => updateRoot('name', v)}
                  required
                  placeholder="e.g. Lumina Creative"
                />
                <label className="x-field">
                  <span>Industry *</span>
                  <select
                    value={industries.includes(form.industry) ? form.industry : form.industry ? 'Other' : ''}
                    onChange={e => {
                      const value = e.target.value
                      updateRoot('industry', value === 'Other' ? '' : value)
                      updateRoot('sector', '')
                    }}
                    required={!form.industry}
                  >
                    <option value="">Select Industry</option>
                    {industries.filter(x => x !== 'Other').map(x => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                    <option value="Other">Other</option>
                  </select>
                </label>
                {(!industries.includes(form.industry) || !form.industry) && (
                  <Field
                    label="Custom Industry"
                    value={form.industry}
                    onChange={v => updateRoot('industry', v)}
                    required
                    placeholder="Enter industry"
                  />
                )}
                <label className="x-field">
                  <span>Sector</span>
                  <select
                    value={
                      (sectors[form.industry] || []).includes(form.sector)
                        ? form.sector
                        : form.sector ? 'Other' : ''
                    }
                    onChange={e => {
                      const value = e.target.value
                      updateRoot('sector', value === 'Other' ? '' : value)
                    }}
                  >
                    <option value="">Select Sector</option>
                    {(sectors[form.industry] || []).filter(x => x !== 'Other').map(x => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                    <option value="Other">Other</option>
                  </select>
                </label>
                {(!(sectors[form.industry] || []).includes(form.sector) || !form.sector) && (
                  <Field
                    label="Custom Sector"
                    value={form.sector}
                    onChange={v => updateRoot('sector', v)}
                    placeholder="Enter sector"
                  />
                )}
                <Field
                  label="Website"
                  value={form.website}
                  onChange={v => updateRoot('website', v)}
                  placeholder="https://brand.com"
                />
              </div>
              <div className="brand-service-panel">
                <h4>Person of Contact</h4>
                <div className="brand-grid">
                  <Field
                    label="Name"
                    value={form.pocDetails.primary.name}
                    onChange={v => updateContact('primary', 'name', v)}
                    placeholder="Contact person name"
                  />
                  <Field
                    label="Designation"
                    value={form.pocDetails.primary.designation}
                    onChange={v => updateContact('primary', 'designation', v)}
                    placeholder="e.g. Marketing Manager"
                  />
                  <Field
                    label="Email"
                    type="email"
                    value={form.pocDetails.primary.email}
                    onChange={v => updateContact('primary', 'email', v)}
                    placeholder="contact@brand.com"
                  />
                  <Field
                    label="Mobile"
                    value={form.pocDetails.primary.mobile}
                    onChange={v => updateContact('primary', 'mobile', v)}
                    placeholder="Contact number"
                  />
                </div>
              </div>
              <div className="brand-account-toolbar">
                <h4>Brand Accounts</h4>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    updateRoot('accounts', [...form.accounts, emptyAccount()])
                    setExpandedAccounts(v => [...v, form.accounts.length])
                  }}
                >
                  <Plus size={15} /> Add Retainer / Project
                </button>
              </div>
              <p className="brand-hint">
                A brand can have multiple Retainer and Project accounts simultaneously.
              </p>
              {form.accounts.map((account, index) => (
                <div className="brand-account-card" key={index}>
                  <button
                    type="button"
                    className="brand-account-head"
                    onClick={() =>
                      setExpandedAccounts(v =>
                        v.includes(index)
                          ? v.filter(x => x !== index)
                          : [...v, index]
                      )
                    }
                  >
                    <span>
                      <BriefcaseBusiness size={17} />
                      Account {index + 1}: {account.accountName || account.accountType}
                    </span>
                    {expandedAccounts.includes(index)
                      ? <ChevronUp size={18} />
                      : <ChevronDown size={18} />}
                  </button>
                  {expandedAccounts.includes(index) && (
                    <div className="brand-grid">
                      <Field
                        label="Account Name"
                        value={account.accountName}
                        onChange={v => updateAccount(index, 'accountName', v)}
                        placeholder="e.g. Social Media Retainer"
                      />
                      <Field
                        label="Account Type"
                        value={account.accountType}
                        onChange={v => updateAccount(index, 'accountType', v)}
                        options={['Retainer', 'Project']}
                        required
                      />
                      <Field
                        label="Account Status"
                        value={account.status}
                        onChange={v => updateAccount(index, 'status', v)}
                        options={['Onboarding', 'Active', 'Completed', 'On Hold']}
                      />
                      <button
                        type="button"
                        className="btn btn--danger brand-remove-account"
                        disabled={form.accounts.length === 1}
                        onClick={() => {
                          updateRoot('accounts', form.accounts.filter((_, i) => i !== index))
                          setExpandedAccounts(v =>
                            v.filter(x => x !== index).map(x => x > index ? x - 1 : x)
                          )
                        }}
                      >
                        <Trash2 size={15} /> Remove Account
                      </button>
                      <div className="brand-service-panel brand-sow">
                        <div className="brand-account-toolbar">
                          <h4>Scope of Work</h4>
                          <button
                            type="button"
                            className="btn btn--primary"
                            onClick={() => {
                              const rows = account.scopeOfWork || []
                              updateAccount(index, 'scopeOfWork', [
                                ...rows,
                                { service: '', platform: '', departments: [], quantity: '', tat: '' }
                              ])
                            }}
                          >
                            <Plus size={15} /> Add Scope
                          </button>
                        </div>
                        <div className="brand-sow-table-wrap">
                          <table className="brand-sow-table">
                            <thead>
                              <tr>
                                <th>Services</th>
                                <th>Platforms</th>
                                <th>Departments (in verification order)</th>
                                <th>Quantity</th>
                                <th>TAT (days)</th>
                                <th>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(account.scopeOfWork || []).map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                  <td>
                                    <select
                                      value={row.service || ''}
                                      onChange={e => {
                                        const rows = [...(account.scopeOfWork || [])]
                                        rows[rowIndex] = { ...rows[rowIndex], service: e.target.value }
                                        updateAccount(index, 'scopeOfWork', rows)
                                      }}
                                    >
                                      <option value="">Select Service</option>
                                      {(account.accountType === 'Retainer'
                                        ? retainerServices
                                        : projectServices
                                      ).map(service => (
                                        <option key={service} value={service}>{service}</option>
                                      ))}
                                    </select>
                                  </td>
                                  <td>
                                    <select
                                      value={row.platform || ''}
                                      onChange={e => {
                                        const rows = [...(account.scopeOfWork || [])]
                                        rows[rowIndex] = { ...rows[rowIndex], platform: e.target.value }
                                        updateAccount(index, 'scopeOfWork', rows)
                                      }}
                                    >
                                      <option value="">Select Platform</option>
                                      {platforms.map(platform => (
                                        <option key={platform} value={platform}>{platform}</option>
                                      ))}
                                    </select>
                                  </td>
                                  <td>
                                    <MultiSelect
                                      options={sowDepartments}
                                      value={row.departments || (row.department ? [row.department] : [])}
                                      onChange={departments => {
                                        const rows = [...(account.scopeOfWork || [])]
                                        rows[rowIndex] = { ...rows[rowIndex], departments, department: '' }
                                        updateAccount(index, 'scopeOfWork', rows)
                                      }}
                                    />
                                    <small>{(row.departments || (row.department ? [row.department] : [])).join(' → ')}</small>
                                  </td>
                                  <td>
                                    <input
                                      type="number"
                                      min="0"
                                      value={row.quantity ?? ''}
                                      onChange={e => {
                                        const rows = [...(account.scopeOfWork || [])]
                                        rows[rowIndex] = { ...rows[rowIndex], quantity: e.target.value }
                                        updateAccount(index, 'scopeOfWork', rows)
                                      }}
                                      placeholder="Qty"
                                    />
                                  </td>
                                  <td>
                                    <input
                                      type="number"
                                      min="1"
                                      step="1"
                                      value={row.tat ?? ''}
                                      onChange={e => {
                                        const rows = [...(account.scopeOfWork || [])]
                                        rows[rowIndex] = { ...rows[rowIndex], tat: e.target.value }
                                        updateAccount(index, 'scopeOfWork', rows)
                                      }}
                                      placeholder="Days"
                                    />
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="icon-btn icon-btn--danger"
                                      title="Remove scope"
                                      onClick={() =>
                                        updateAccount(
                                          index,
                                          'scopeOfWork',
                                          (account.scopeOfWork || []).filter((_, i) => i !== rowIndex)
                                        )
                                      }
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      {account.accountType === 'Retainer' ? (
                        <>
                          <MultiSelect
                            label="Retainer Services"
                            options={retainerServices}
                            value={account.services || []}
                            onChange={v => updateAccount(index, 'services', v)}
                          />
                          {(account.services || []).map(service => (
                            <div className="brand-service-panel" key={service}>
                              <h4>{service}</h4>
                              <div className="brand-grid">
                                {(serviceFields[service] || []).map(field =>
                                  field === 'Platforms' ||
                                    field === 'Objectives' ||
                                    field === 'Target Geography' ? (
                                    <MultiSelect
                                      key={field}
                                      label={field}
                                      options={
                                        field === 'Objectives'
                                          ? ['Awareness', 'Reach', 'Engagement', 'Traffic', 'Leads', 'Sales', 'App Installs']
                                          : field === 'Target Geography'
                                            ? ['Local', 'City', 'State', 'National', 'International']
                                            : platforms
                                      }
                                      value={account.serviceDetails?.[service]?.[field] || []}
                                      onChange={v => updateServiceDetail(index, service, field, v)}
                                    />
                                  ) : (
                                    <Field
                                      key={field}
                                      label={field}
                                      type={
                                        /Monthly|Target CPL|Spend|SLA|Reviews|Keywords|Campaigns|Templates|Posts|Reels|Carousels|Stories|Blogs|Videos|Shorts|Banners|Thumbnails|Pages|Updates|Reports|Plans|Captions/i.test(field)
                                          ? 'number'
                                          : field === 'Remarks' || field === 'Performance Target'
                                            ? 'textarea'
                                            : 'text'
                                      }
                                      value={account.serviceDetails?.[service]?.[field] || ''}
                                      onChange={v => updateServiceDetail(index, service, field, v)}
                                      min="0"
                                      placeholder={field === 'Remarks' ? 'Additional scope details' : ''}
                                    />
                                  )
                                )}
                              </div>
                            </div>
                          ))}
                        </>
                      ) : (
                        <>
                          <MultiSelect
                            label="Project Services"
                            options={projectServices}
                            value={account.projectServices || []}
                            onChange={v => updateAccount(index, 'projectServices', v)}
                          />
                          {(account.projectServices || []).map(service => (
                            <div className="brand-service-panel" key={service}>
                              <h4>{service}</h4>
                              <div className="brand-grid">
                                {(projectFields[service] || []).map(field => (
                                  <Field
                                    key={field}
                                    label={field}
                                    type={
                                      /Count|Quantity|Days|Duration|Budget|Size|Pages|Variations|Routes|Revisions|Guest|Markets/i.test(field)
                                        ? 'number'
                                        : field === 'Remarks' || field === 'Scope' || field === 'Concept' || field === 'Deliverables'
                                          ? 'textarea'
                                          : 'text'
                                    }
                                    value={account.projectDetails?.[service]?.[field] || ''}
                                    onChange={v => updateProjectDetail(index, service, field, v)}
                                    min="0"
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </Section>
            <Section
              number="02"
              title="Agreement & Commercials"
              description="Agreement PDF, contract dates, billing, fees and milestones."
              icon={FileText}
            >
              {form.accounts.map((a, i) => (
                <div className="brand-service-panel" key={i}>
                  <h4>Account {i + 1} — {a.accountName || a.accountType}</h4>
                  <div className="brand-grid">
                    <Field
                      label="Agreement Signing Date"
                      type="date"
                      value={a.agreement?.signingDate}
                      onChange={v => updateAccountNested(i, 'agreement', 'signingDate', v)}
                    />
                    <Field
                      label="Account Start Date"
                      type="date"
                      value={a.agreement?.startDate}
                      onChange={v => updateAccountNested(i, 'agreement', 'startDate', v)}
                    />
                    <Field
                      label="Account End Date"
                      type="date"
                      value={a.agreement?.endDate}
                      onChange={v => updateAccountNested(i, 'agreement', 'endDate', v)}
                    />
                    <Field
                      label="Agreement / PO Number"
                      value={a.agreement?.number}
                      onChange={v => updateAccountNested(i, 'agreement', 'number', v)}
                    />
                    <label className="x-field">
                      <span>Agreement PDF</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={e => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          if (file.type !== 'application/pdf' || file.size > 5 * 1024 * 1024) {
                            setError('Agreement must be a PDF smaller than 5 MB')
                            e.target.value = ''
                            return
                          }
                          setError('')
                          setAgreementFiles(f => ({ ...f, [i]: file }))
                        }}
                      />
                      {agreementFiles?.[i] && (
                        <small>{agreementFiles[i].name}</small>
                      )}
                      {!agreementFiles?.[i] && a.agreement?.document && (
                        <small>Existing agreement PDF saved</small>
                      )}
                    </label>
                    {a.accountType === 'Retainer' ? (
                      <>
                        <Field
                          label="Retainer Fee"
                          type="number"
                          value={a.commercial?.retainerFee}
                          onChange={v => updateAccountNested(i, 'commercial', 'retainerFee', v)}
                          min="0"
                        />
                        <Field
                          label="Fee Frequency"
                          value={a.commercial?.feeFrequency}
                          onChange={v => updateAccountNested(i, 'commercial', 'feeFrequency', v)}
                          options={['Monthly', 'Quarterly', 'Half Yearly', 'Annual']}
                        />
                      </>
                    ) : (
                      <>
                        <Field
                          label="Project Value"
                          type="number"
                          value={a.commercial?.projectValue}
                          onChange={v => updateAccountNested(i, 'commercial', 'projectValue', v)}
                          min="0"
                        />
                        <Field
                          label="Billing Frequency"
                          value={a.commercial?.billingFrequency}
                          onChange={v => updateAccountNested(i, 'commercial', 'billingFrequency', v)}
                          options={['Advance', 'Milestone Based', 'Monthly', 'On Completion', 'Custom']}
                        />
                      </>
                    )}
                    <Field
                      label="Payment Terms"
                      value={a.commercial?.paymentTerms}
                      onChange={v => updateAccountNested(i, 'commercial', 'paymentTerms', v)}
                      placeholder="e.g. 30 days"
                    />
                    <Field
                      label="Billing Terms"
                      value={a.commercial?.billingTerms}
                      onChange={v => updateAccountNested(i, 'commercial', 'billingTerms', v)}
                    />
                    <Field
                      label="Milestones"
                      type="textarea"
                      value={a.commercial?.milestones}
                      onChange={v => updateAccountNested(i, 'commercial', 'milestones', v)}
                    />
                    <Field
                      label="Additional Costs"
                      type="textarea"
                      value={a.commercial?.additionalCosts}
                      onChange={v => updateAccountNested(i, 'commercial', 'additionalCosts', v)}
                    />
                    <Field
                      label="Commercial Notes"
                      type="textarea"
                      value={a.commercial?.notes}
                      onChange={v => updateAccountNested(i, 'commercial', 'notes', v)}
                    />
                  </div>
                </div>
              ))}
            </Section>
            <Section
              number="03"
              title="Statutory & Billing"
              description="Legal and taxation details."
              icon={Receipt}
            >
              <div className="brand-grid">
                <Field
                  label="Legal Entity Name"
                  value={form.statutoryBilling.legalEntity}
                  onChange={v => updateNested('statutoryBilling', 'legalEntity', v)}
                />
                <Field
                  label="GSTIN"
                  value={form.statutoryBilling.gstin}
                  onChange={v => updateNested('statutoryBilling', 'gstin', v)}
                />
                <Field
                  label="PAN"
                  value={form.statutoryBilling.pan}
                  onChange={v => updateNested('statutoryBilling', 'pan', v)}
                />
                <Field
                  label="State"
                  value={form.statutoryBilling.state}
                  onChange={v => updateNested('statutoryBilling', 'state', v)}
                />
                <Field
                  label="Billing Address"
                  type="textarea"
                  value={form.statutoryBilling.address}
                  onChange={v => updateNested('statutoryBilling', 'address', v)}
                />
                <Field
                  label="GST Certificate URL"
                  value={form.statutoryBilling.gstCertificate}
                  onChange={v => updateNested('statutoryBilling', 'gstCertificate', v)}
                />
                <Field
                  label="PAN Document URL"
                  value={form.statutoryBilling.panDocument}
                  onChange={v => updateNested('statutoryBilling', 'panDocument', v)}
                />
              </div>
            </Section>
            <Section
              number="04"
              title="Internal Account Ownership"
              description="Internal team allocation and brand status."
              icon={ShieldCheck}
            >
              <div className="brand-grid">
                <Field
                  label="Business Development Owner"
                  value={form.ownership.businessDevelopmentOwner || ''}
                  onChange={v => updateNested('ownership', 'businessDevelopmentOwner', v)}
                  options={employees.map(e => e.name ? `${e.name} (${e._id || e.id})` : e._id || e.id).filter(Boolean)}
                />
                <Field
                  label="Account Manager"
                  value={form.ownership.accountManager || ''}
                  onChange={v => updateNested('ownership', 'accountManager', v)}
                  options={employees.map(e => e.name ? `${e.name} (${e._id || e.id})` : e._id || e.id).filter(Boolean)}
                />
                <Field
                  label="Brand Status"
                  value={form.ownership.status}
                  onChange={v => updateNested('ownership', 'status', v)}
                  options={['Active', 'Prospect', 'Onboarding', 'Inactive', 'Archived']}
                />
                <Field
                  label="Internal Notes"
                  type="textarea"
                  value={form.ownership.internalNotes}
                  onChange={v => updateNested('ownership', 'internalNotes', v)}
                />
              </div>
            </Section>
            <Section
              number="05"
              title="Brand Assets & Access"
              description="Brand references, asset folders and workspace links."
              icon={FolderOpen}
            >
              <div className="brand-grid">
                <Field
                  label="Brand Guidelines URL"
                  value={form.brandAssets.guidelines}
                  onChange={v => updateNested('brandAssets', 'guidelines', v)}
                />
                <Field
                  label="Logo / Brand Assets URL"
                  value={form.brandAssets.logoAssets}
                  onChange={v => updateNested('brandAssets', 'logoAssets', v)}
                />
                <Field
                  label="Assets Folder URL"
                  value={form.brandAssets.assetsFolder}
                  onChange={v => updateNested('brandAssets', 'assetsFolder', v)}
                />
                <Field
                  label="Credential Vault Reference"
                  value={form.brandAssets.credentialReference}
                  onChange={v => updateNested('brandAssets', 'credentialReference', v)}
                  placeholder="Vault item / secure reference only"
                />
                <Field
                  label="Communication Group URL"
                  value={form.brandAssets.communicationGroup}
                  onChange={v => updateNested('brandAssets', 'communicationGroup', v)}
                />
                <Field
                  label="Workspace URL"
                  value={form.brandAssets.workspace}
                  onChange={v => updateNested('brandAssets', 'workspace', v)}
                />
              </div>
              <p className="brand-security-note">
                Never store raw passwords here. Use a secure password manager or vault reference.
              </p>
            </Section>
            <div className="au-form-actions">
              {error && <p className="form-error" role="alert">{error}</p>}
              <button
                type="button"
                className="btn"
                onClick={resetForm}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                disabled={busy}
              >
                <Save size={16} />
                {busy ? 'Saving…' : editing ? 'Save Brand' : 'Create Brand'}
              </button>
            </div>
          </form>
        </div>
      )}
      {!loading && companies.length > 0 && (
        <>
          <section className="au-overview brand-overview">
            <h2 className="section-title">Overview</h2>
            <div className="stats-grid brand-stats">
              {overviewCards.map(card => (
                <StatCard
                  key={card.label}
                  label={card.label}
                  value={card.value}
                  icon={card.icon}
                  active={filter === card.key}
                  onClick={() => setFilter(filter === card.key ? 'ALL' : card.key)}
                />
              ))}
            </div>
          </section>
          <div className="au-toolbar au-toolbar--wide">
            <div className="au-search au-search--wide">
              <Search size={16} className="au-search-icon" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setQuery('') }}
                placeholder="Search brands…"
                aria-label="Search brands"
                autoComplete="off"
              />
              {query && (
                <button type="button" className="au-search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </>
      )}
      <div className="brand-layout">
        <div className="brand-main">
          {!loading && companies.length > 0 && (
            <div className="brand-section-head">
              <h2 className="section-title">Brands</h2>
              <span className="au-search-count">{q || filter !== 'ALL' ? `${shown.length} of ${companies.length}` : companies.length} brands</span>
            </div>
          )}
          {loading ? <p className="muted">Loading…</p> : companies.length === 0 ? (
            <div className="au-empty"><Building2 size={30} /><p>No brands yet. Press “Add Brand” to create the first one.</p></div>
          ) : shown.length === 0 ? (
            <div className="au-empty"><Search size={30} /><p>{q ? `No brands match “${query.trim()}”.` : 'No brands in this view.'}</p></div>
          ) : (
            <div className="brand-grid">
              {shown.map(c => (
                <button key={c.id} type="button" className="brand-card" onClick={() => setOpenToastId(c.id)}>
                  <span className="brand-card__logo">
                    {c.logo ? <img src={c.logo} alt="" /> : <span>{initialsOf(c.name)}</span>}
                  </span>
                  <strong className="brand-card__name" title={c.name}>{c.name}</strong>
                  <span className="brand-card__industry" title={c.industry || ''}>{c.industry || '—'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {!loading && companies.length > 0 && (
          <aside className="brand-upcoming" aria-label="Upcoming brands">
            <div className="brand-upcoming__head">
              <h2 className="section-title">Upcoming Brands</h2>
              <span className="au-search-count">{upcoming.length}</span>
            </div>
            {upcoming.length === 0 ? (
              <p className="brand-upcoming__empty">No upcoming brands.</p>
            ) : (
              <ul className="brand-upcoming__list">
                {upcoming.map(c => (
                  <li key={c.id}>
                    <button type="button" className="brand-upcoming__item" onClick={() => setOpenToastId(c.id)} title={`View ${c.name}`}>
                      <span className="brand-card__logo brand-card__logo--sm">
                        {c.logo ? <img src={c.logo} alt="" /> : <span>{initialsOf(c.name)}</span>}
                      </span>
                      <span className="brand-upcoming__text">
                        <strong>{c.name}</strong>
                        <span>Industry: {c.industry || '—'}</span>
                        <span>Sector: {c.sector || '—'}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}
      </div>
      {viewed && (
        <div className="modal-overlay" onClick={() => setOpenToastId(null)}>
          <div className="modal brand-view" role="dialog" aria-modal="true" aria-label={`${viewed.name} details`} onClick={e => e.stopPropagation()}>
            <div className="brand-view__head">
              <div className="brand-card__logo brand-card__logo--sm">
                {viewed.logo ? <img src={viewed.logo} alt="" /> : <span>{initialsOf(viewed.name)}</span>}
              </div>
              <div>
                <h3>{viewed.name}</h3>
                {viewed.industry && <p>{[viewed.industry, viewed.sector].filter(Boolean).join(' · ')}</p>}
              </div>
              <button type="button" className="btn" onClick={() => { setOpenToastId(null); openEdit(viewed) }}><Pencil size={15} /> Edit</button>
              <button type="button" className="btn" onClick={() => setAssignTarget(viewed)}><Users size={15} /> Assign</button>
              <button type="button" className="btn btn--danger" onClick={() => setDelTarget(viewed)}><Trash2 size={15} /> Delete</button>
              <button type="button" className="icon-btn" onClick={() => setOpenToastId(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="brand-view__grid">
              <section>
                <h4>Brand</h4>
                <dl className="brand-view__rows">
                  <div><dt>Status</dt><dd>{viewed.ownership?.status || 'Active'}</dd></div>
                  <div><dt>Email</dt><dd>{viewed.email || '—'}</dd></div>
                  <div><dt>Website</dt><dd>{viewed.website || '—'}</dd></div>
                </dl>
              </section>
              <section>
                <h4>Contact person</h4>
                <dl className="brand-view__rows">
                  {['name', 'designation', 'email', 'mobile'].map(key => (
                    <div key={key}><dt>{key[0].toUpperCase() + key.slice(1)}</dt><dd>{viewed.pocDetails?.primary?.[key] || '—'}</dd></div>
                  ))}
                </dl>
              </section>
              <section>
                <h4>Accounts</h4>
                {!viewed.accounts?.length && <p className="muted">No accounts yet</p>}
                {(viewed.accounts || []).map((a, i) => (
                  <div key={i} className="brand-view__account">
                    <strong>{a.accountName || a.accountType}</strong>
                    <span>{[a.accountType, a.status].filter(Boolean).join(', ')}</span>
                    <small>{(a.accountType === 'Project' ? a.projectServices : a.services)?.join(', ') || 'No services selected'}</small>
                  </div>
                ))}
              </section>
            </div>
            <CompanyTasks key={viewed.id} company={viewed} user={me} />
          </div>
        </div>
      )}
      {assignTarget && (
        <AssignPeopleModal
          brand={assignTarget}
          onClose={() => setAssignTarget(null)}
          onSaved={() => { setNotice(`People for ${assignTarget.name} were updated.`); setAssignTarget(null) }}
        />
      )}
      {delTarget && (
        <div className="modal-overlay" onClick={() => setDelTarget(null)}>
          <div className="modal modal--narrow" onClick={e => e.stopPropagation()}>
            <div className="au-ban-head"><span><Trash2 size={20} /></span><div><h3>Delete {delTarget.name}?</h3><p>This removes the brand and its logo. This cannot be undone.</p></div></div>
            <div className="modal__footer">
              <button type="button" className="btn" onClick={() => setDelTarget(null)} disabled={delBusy}>Cancel</button>
              <button type="button" className="btn btn--danger" onClick={confirmDelete} disabled={delBusy}>{delBusy ? 'Deleting…' : 'Yes, delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
