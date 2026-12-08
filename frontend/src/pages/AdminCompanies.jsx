
import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  Building2,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  BriefcaseBusiness,
  Globe,
  FileText,
  Users,
  ShieldCheck,
  FolderOpen,
  ChevronDown,
  ChevronUp,
  Upload,
  Copy,
} from 'lucide-react'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/adminextra.css'

const API = '/api/admin/companies'

const INDUSTRIES = [
  'Real Estate',
  'FMCG',
  'BFSI',
  'Healthcare',
  'Hospitality',
  'Lifestyle',
  'E-commerce',
  'Education',
  'Fitness & Wellness',
  'Other',
]

const SECTORS = {
  'Real Estate': ['First Home', 'Second Home', 'Luxury Housing', 'Commercial', 'Retail', 'Industrial', 'Mixed Use', 'Plots & Land', 'Redevelopment', 'Other'],
  FMCG: ['Food & Beverages', 'Personal Care', 'Home Care', 'Consumer Goods', 'Other'],
  BFSI: ['Banking', 'Insurance', 'Fintech', 'Investment', 'NBFC', 'Other'],
  Healthcare: ['Hospital', 'Clinic', 'Pharma', 'Medical Devices', 'Diagnostics', 'Other'],
  Hospitality: ['Hotel', 'Resort', 'Banquet', 'Restaurant', 'Cafe', 'Travel', 'Other'],
  Lifestyle: ['Fashion', 'Beauty', 'Luxury', 'Jewellery', 'Home Decor', 'Other'],
  'E-commerce': ['Marketplace', 'D2C', 'Retail', 'Other'],
  Education: ['School', 'College', 'University', 'EdTech', 'Coaching', 'Other'],
  'Fitness & Wellness': ['Gym', 'Fitness Studio', 'Wellness', 'Nutrition', 'Other'],
  Other: ['Other'],
}

const RETAINER_SERVICES = [
  'Social Media Management',
  'Creative Production & Design',
  'Performance Marketing',
  'SEO & AEO',
  'Email Marketing',
  'WhatsApp Marketing',
  'Content Strategy & Copywriting',
  'Online Reputation Management',
  'Website Management',
  'Community Management',
  'Digital Analytics & Reporting',
]

const PROJECT_SERVICES = [
  'Short Films / Production Videos',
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
  'Other Custom Projects',
]

const PLATFORMS = [
  'META (Instagram + Facebook)',
  'LinkedIn',
  'X',
  'Threads',
  'Pinterest',
  'YouTube',
  'GMB',
]

const CREATIVE_PLATFORMS = [
  'META',
  'LinkedIn',
  'X',
  'Threads',
  'Pinterest',
  'YouTube',
  'Google Ads',
  'Meta Ads',
  'Website',
  'Print',
  'Other',
]

const CREATIVE_DELIVERABLES = [
  'Static Creatives',
  'Carousels',
  'Ad Creatives',
  'Banners',
  'Brochure Adaptations',
  'Social Media Adaptations',
  'Presentation Designs',
  'Other',
]

const AD_PLATFORMS = [
  'Meta Ads',
  'Google Search',
  'Google Display',
  'Performance Max',
  'YouTube Ads',
  'LinkedIn Ads',
  'Other',
]

const SEO_SERVICES = [
  'Technical SEO',
  'On-page SEO',
  'Off-page SEO',
  'Keyword Research',
  'Website Optimisation',
  'Blog Writing',
  'Landing Page Optimisation',
  'Website Maintenance',
  'AEO',
]

const PROJECT_FIELDS = {
  'Short Films / Production Videos': [
    ['Number of Films', 'number'],
    ['Film Duration', 'text'],
    ['Shoot Days', 'number'],
    ['Video Formats', 'text'],
    ['Editing / Post-production', 'select', ['Included', 'Not Included']],
  ],
  'Videos / AV': [
    ['Number of Videos', 'number'],
    ['Video Duration', 'text'],
    ['Shoot Days', 'number'],
    ['Animation / Motion Graphics', 'select', ['Included', 'Not Included']],
    ['Editing', 'select', ['Included', 'Not Included']],
  ],
  Outdoor: [
    ['Number of Locations', 'number'],
    ['Media Formats', 'text'],
    ['Sizes', 'text'],
    ['Campaign Duration', 'text'],
    ['Media Buying', 'select', ['Included', 'Not Included']],
  ],
  Print: [
    ['Number of Ads', 'number'],
    ['Publication', 'text'],
    ['Ad Sizes', 'text'],
    ['Language', 'text'],
    ['Release Dates', 'text'],
  ],
  'Influencer Marketing': [
    ['Nano Influencers', 'number'],
    ['Micro Influencers', 'number'],
    ['Macro Influencers', 'number'],
    ['Celebrity Influencers', 'number'],
    ['Total Collaborations', 'number'],
    ['Deliverables', 'multiline'],
    ['Collaboration Type', 'select', ['Barter', 'Paid', 'Both']],
    ['Campaign Start Date', 'date'],
    ['Campaign End Date', 'date'],
  ],
  Innovations: [
    ['Campaign Concept', 'multiline'],
    ['Number of Activations', 'number'],
    ['Installation / Fabrication', 'multiline'],
    ['Execution Locations', 'multiline'],
    ['Campaign Start Date', 'date'],
    ['Campaign End Date', 'date'],
  ],
  Releasing: [
    ['Project / Campaign Name', 'text'],
    ['Release Deliverables', 'multiline'],
    ['Media Platforms', 'multiline'],
    ['Release Start Date', 'date'],
    ['Release End Date', 'date'],
    ['Release Schedule', 'multiline'],
  ],
  PR: [
    ['Press Releases', 'number'],
    ['Media Coverage', 'multiline'],
    ['Publication Outreach', 'number'],
    ['PR Campaign Start Date', 'date'],
    ['PR Campaign End Date', 'date'],
  ],
  'Site Branding': [
    ['Locations', 'number'],
    ['Hoardings', 'number'],
    ['Signages', 'number'],
    ['Directional Signages', 'number'],
    ['Site Office Branding', 'text'],
    ['Other Branding Elements', 'multiline'],
  ],
  'Renders & Walkthrough': [
    ['3D Renders', 'number'],
    ['Interior Renders', 'number'],
    ['Exterior Renders', 'number'],
    ['Walkthrough Videos', 'number'],
    ['Animation Duration', 'text'],
  ],
  'Brand Identity & Stationery': [
    ['Logo Design', 'select', ['Yes', 'No']],
    ['Brand Guidelines', 'select', ['Yes', 'No']],
    ['Business Stationery', 'multiline'],
    ['Visiting Cards', 'number'],
    ['Letterheads', 'number'],
    ['Brand Collaterals', 'multiline'],
  ],
  'Logo Design': [
    ['Logo Concepts', 'number'],
    ['Final Variations', 'number'],
    ['Revision Rounds', 'number'],
    ['Brand Guidelines', 'select', ['Yes', 'No']],
  ],
  'Brand Strategy & Positioning': [
    ['Brand Research', 'select', ['Yes', 'No']],
    ['Consumer Research', 'select', ['Yes', 'No']],
    ['Competitor Analysis', 'select', ['Yes', 'No']],
    ['Brand Positioning', 'multiline'],
    ['Brand Communication', 'multiline'],
    ['Strategy Document', 'select', ['Yes', 'No']],
  ],
  'Exhibition & Events': [
    ['Number of Events', 'number'],
    ['Stall Size', 'text'],
    ['Design / Fabrication', 'select', ['Included', 'Not Included']],
    ['Event Branding', 'multiline'],
    ['Event Management', 'select', ['Included', 'Not Included']],
  ],
  'Website Development': [
    ['Website Type', 'select', ['Corporate', 'Project', 'E-commerce', 'Other']],
    ['Number of Pages', 'number'],
    ['UI / UX', 'select', ['Included', 'Not Included']],
    ['Development', 'select', ['Included', 'Not Included']],
    ['CMS', 'text'],
    ['SEO Setup', 'select', ['Included', 'Not Included']],
    ['Maintenance', 'select', ['Included', 'Not Included']],
  ],
  'Campaign Concept & Execution': [
    ['Campaign Name', 'text'],
    ['Objective', 'multiline'],
    ['Creative Concepts', 'number'],
    ['Deliverables', 'multiline'],
    ['Channels', 'multiline'],
    ['Campaign Start Date', 'date'],
    ['Campaign End Date', 'date'],
  ],
  'Photography & Videography': [
    ['Shoot Days', 'number'],
    ['Photography Requirements', 'multiline'],
    ['Edited Photographs', 'number'],
    ['Videos', 'number'],
    ['Shoot Location', 'text'],
  ],
  'On-ground Activations': [
    ['Number of Activations', 'number'],
    ['Locations', 'multiline'],
    ['Duration', 'text'],
    ['Manpower', 'number'],
    ['Fabrication / Production', 'multiline'],
  ],
  'Other Custom Projects': [
    ['Project Name', 'text'],
    ['Scope', 'multiline'],
    ['Deliverables', 'multiline'],
    ['Quantity', 'number'],
    ['Unit', 'select', ['Nos', 'Days', 'Hours', 'Locations', 'Campaigns', 'Pages', 'Videos', 'Other']],
    ['Timeline Start Date', 'date'],
    ['Timeline End Date', 'date'],
  ],
}

const RETAINER_FIELDS = {
  'Social Media Management': [
    ['Platforms', 'multi', PLATFORMS],
    ['Static Posts / Month', 'number'],
    ['Reels / Month', 'number'],
    ['Carousels / Month', 'number'],
    ['Stories / Month', 'number'],
    ['Blogs / Articles / Month', 'number'],
    ['Long-form Videos / Month', 'number'],
    ['Shorts / Month', 'number'],
    ['Banners / Month', 'number'],
    ['Thumbnails / Month', 'number'],
  ],
  'Creative Production & Design': [
    ['Usage Platforms', 'multi', CREATIVE_PLATFORMS],
    ['Deliverables', 'multi', CREATIVE_DELIVERABLES],
    ['Static Creatives / Month', 'number'],
    ['Carousels / Month', 'number'],
    ['Ad Creatives / Month', 'number'],
    ['Banners / Month', 'number'],
    ['Brochure Adaptations / Month', 'number'],
    ['Social Media Adaptations / Month', 'number'],
    ['Presentation Designs / Month', 'number'],
    ['Other Deliverables / Month', 'number'],
    ['Other Details', 'multiline'],
  ],
  'Performance Marketing': [
    ['Advertising Platforms', 'multi', AD_PLATFORMS],
    ['Video Creatives / Reels / Month', 'number'],
    ['Static Creatives / Month', 'number'],
    ['Carousels / Month', 'number'],
    ['Banners / Month', 'number'],
    ['Other Creatives / Month', 'number'],
    ['Monthly Media Spend (₹)', 'number'],
    ['Media Spend Responsibility', 'select', ['Client', 'Agency']],
    ['Campaign Objective', 'select', ['Leads', 'Sales', 'Traffic', 'Awareness', 'App Installs', 'Other']],
    ['Target Geography', 'text'],
    ['Monthly Performance Target', 'text'],
    ['CPL Threshold (₹)', 'number'],
  ],
  'SEO & AEO': [
    ['Services', 'multi', SEO_SERVICES],
    ['Keywords / Month', 'number'],
    ['Blogs / Month', 'number'],
    ['Backlinks / Month', 'number'],
    ['Landing Pages / Month', 'number'],
    ['Technical Audits / Month', 'number'],
    ['Guest Posts / Month', 'number'],
    ['Other Activities / Month', 'number'],
    ['Other Details', 'multiline'],
  ],
  'Email Marketing': [
    ['Deliverables', 'multiline'],
    ['Campaigns / Month', 'number'],
    ['Email Templates / Month', 'number'],
    ['Automation / Flows', 'multiline'],
  ],
  'WhatsApp Marketing': [
    ['Deliverables', 'multiline'],
    ['Campaigns / Month', 'number'],
    ['Templates / Month', 'number'],
    ['Automation / Flows', 'multiline'],
  ],
  'Content Strategy & Copywriting': [
    ['Deliverables', 'multiline'],
    ['Content Pieces / Month', 'number'],
    ['Copywriting Scope', 'multiline'],
    ['Monthly Scope / Description', 'multiline'],
  ],
  'Online Reputation Management': [
    ['Deliverables', 'multiline'],
    ['Platforms Covered', 'multiline'],
    ['Monthly Scope / Description', 'multiline'],
  ],
  'Website Management': [
    ['Deliverables', 'multiline'],
    ['Website / Pages Covered', 'multiline'],
    ['Monthly Scope / Description', 'multiline'],
  ],
  'Community Management': [
    ['Deliverables', 'multiline'],
    ['Platforms Covered', 'multiline'],
    ['Monthly Scope / Description', 'multiline'],
  ],
  'Digital Analytics & Reporting': [
    ['Deliverables', 'multiline'],
    ['Reporting Platforms', 'multiline'],
    ['Reports / Month', 'number'],
    ['Monthly Scope / Description', 'multiline'],
  ],
}

const emptyAccount = () => ({
  accountType: 'Retainer',
  accountName: '',
  status: 'Onboarding',
  scopeOfWork: { services: [], details: {} },
  agreement: {
    signingDate: '',
    startDate: '',
    endDate: '',
    agreementNumber: '',
    document: '',
  },
  commercial: {
    retainerFee: '',
    projectValue: '',
    billingFrequency: 'Monthly',
    paymentTerms: '',
    billingTerms: 'Advance',
    milestones: [],
    additionalCosts: {
      mediaSpend: '',
      vendorCosts: '',
      productionBudget: '',
      influencerPayout: '',
      otherExpenses: '',
    },
    notes: '',
  },
})

const emptyForm = () => ({
  name: '',
  email: '',
  brandInformation: {
    brandName: '',
    industry: '',
    sector: '',
    website: '',
  },
  accounts: [emptyAccount()],
  statutoryBilling: {
    legalEntity: '',
    gstin: '',
    pan: '',
    billingAddress: '',
    billingState: '',
    gstCertificate: '',
    panDocument: '',
  },
  pocDetails: {
    primary: { fullName: '', designation: '', mobile: '', email: '' },
    secondary: { fullName: '', designation: '', mobile: '', email: '' },
  },
  ownership: {
    businessDevelopmentOwner: '',
    accountManager: '',
    status: 'Onboarding',
    internalNotes: '',
  },
  brandAssets: {
    brandGuidelines: '',
    logoFiles: '',
    assetsFolderUrl: '',
    credentialReference: '',
    communicationGroupUrl: '',
    projectWorkspaceUrl: '',
  },
})

const states = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Puducherry',
]

function Field({ label, value, onChange, type = 'text', options, placeholder, required }) {
  return (
    <label className="x-field">
      <span>{label}{required && <b className="required-star"> *</b>}</span>
      {type === 'select' ? (
        <select value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}>
          <option value="">Select {label}</option>
          {options?.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
      ) : type === 'multiline' ? (
        <textarea value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3} />
      ) : (
        <input
          type={type}
          value={value ?? ''}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
        />
      )}
    </label>
  )
}

function MultiSelect({ label, value = [], options, onChange }) {
  return (
    <div className="x-field">
      <span>{label}</span>
      <div className="brand-multi">
        {options.map(option => (
          <label key={option} className="brand-check">
            <input
              type="checkbox"
              checked={value.includes(option)}
              onChange={e => onChange(
                e.target.checked
                  ? [...value, option]
                  : value.filter(v => v !== option)
              )}
            />
            {option}
          </label>
        ))}
      </div>
    </div>
  )
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className="brand-section">
      <div className="brand-section-title">
        <span className="brand-section-icon"><Icon size={19} /></span>
        <h3>{title}</h3>
      </div>
      <div className="brand-section-content">{children}</div>
    </section>
  )
}

export default function AdminCompanies() {
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm())
  const [logo, setLogo] = useState(null)
  const [preview, setPreview] = useState('')
  const [removeLogo, setRemoveLogo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [delTarget, setDelTarget] = useState(null)
  const [delBusy, setDelBusy] = useState(false)
  const [expandedAccount, setExpandedAccount] = useState(0)
  const [employees, setEmployees] = useState([])
  const fileRef = useRef(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return companies
    return companies.filter(c =>
      `${c.name} ${c.email} ${c.brandInformation?.industry || ''}`.toLowerCase().includes(q)
    )
  }, [companies, query])

  const loadCompanies = async () => {
    try {
      setLoading(true)
      const { data } = await axios.get(API)
      setCompanies(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load companies')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCompanies()
    axios.get('/api/admin/users')
      .then(({ data }) => setEmployees(Array.isArray(data) ? data : data.users || []))
      .catch(() => setEmployees([]))
  }, [])

  const setTop = (key, value) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const setNested = (section, key, value) =>
    setForm(prev => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }))

  const setBrand = (key, value) =>
    setForm(prev => ({
      ...prev,
      brandInformation: {
        ...prev.brandInformation,
        [key]: value,
      },
      ...(key === 'brandName' ? { name: value } : {}),
    }))

  const updateAccount = (index, section, key, value) => {
    setForm(prev => ({
      ...prev,
      accounts: prev.accounts.map((account, i) =>
        i === index
          ? {
              ...account,
              [section]: {
                ...account[section],
                [key]: value,
              },
            }
          : account
      ),
    }))
  }

  const updateAccountRoot = (index, key, value) => {
    setForm(prev => ({
      ...prev,
      accounts: prev.accounts.map((account, i) =>
        i === index ? { ...account, [key]: value } : account
      ),
    }))
  }

  const updateScope = (index, key, value) => {
    const account = form.accounts[index]
    updateAccount(index, 'scopeOfWork', key, value)
  }

  const updateServiceDetail = (index, service, key, value) => {
    const account = form.accounts[index]
    const details = account.scopeOfWork.details || {}
    updateAccount(index, 'scopeOfWork', 'details', {
      ...details,
      [service]: {
        ...(details[service] || {}),
        [key]: value,
      },
    })
  }

  const toggleService = (index, service, checked) => {
    const account = form.accounts[index]
    const current = account.scopeOfWork.services || []
    updateAccountRoot(index, 'scopeOfWork', {
      ...account.scopeOfWork,
      services: checked
        ? [...current, service]
        : current.filter(s => s !== service),
    })
  }

  const openAdd = () => {
    setEditing(null)
    setForm(emptyForm())
    setLogo(null)
    setPreview('')
    setRemoveLogo(false)
    setExpandedAccount(0)
    setError('')
    setNotice('')
    setFormOpen(true)
  }

  const openEdit = company => {
    const fresh = emptyForm()
    const data = {
      ...fresh,
      ...company,
      brandInformation: {
        ...fresh.brandInformation,
        ...(company.brandInformation || {}),
      },
      accounts: company.accounts?.length
        ? company.accounts
        : [emptyAccount()],
      statutoryBilling: {
        ...fresh.statutoryBilling,
        ...(company.statutoryBilling || {}),
      },
      pocDetails: {
        ...fresh.pocDetails,
        ...(company.pocDetails || {}),
      },
      ownership: {
        ...fresh.ownership,
        ...(company.ownership || {}),
      },
      brandAssets: {
        ...fresh.brandAssets,
        ...(company.brandAssets || {}),
      },
    }

    setEditing(company)
    setForm(d => ({
      ...fresh,
      ...data,
      accounts: data.accounts.map(a => ({
        ...emptyAccount(),
        ...a,
        scopeOfWork: {
          services: [],
          details: {},
          ...(a.scopeOfWork || {}),
        },
        agreement: { ...emptyAccount().agreement, ...(a.agreement || {}) },
        commercial: {
          ...emptyAccount().commercial,
          ...(a.commercial || {}),
          additionalCosts: {
            ...emptyAccount().commercial.additionalCosts,
            ...(a.commercial?.additionalCosts || {}),
          },
        },
      })),
    }))
    setLogo(null)
    setPreview(company.logo || '')
    setRemoveLogo(false)
    setExpandedAccount(0)
    setError('')
    setNotice('')
    setFormOpen(true)
  }

  const addAccount = () => {
    setForm(prev => ({
      ...prev,
      accounts: [...prev.accounts, emptyAccount()],
    }))
    setExpandedAccount(form.accounts.length)
  }

  const removeAccount = index => {
    if (form.accounts.length === 1) {
      setError('Brand must have at least one account assignment')
      return
    }
    setForm(prev => ({
      ...prev,
      accounts: prev.accounts.filter((_, i) => i !== index),
    }))
    setExpandedAccount(0)
  }

  const duplicateAccount = index => {
    const copy = JSON.parse(JSON.stringify(form.accounts[index]))
    copy.accountName = `${copy.accountName || copy.accountType} Copy`
    setForm(prev => ({
      ...prev,
      accounts: [...prev.accounts, copy],
    }))
    setExpandedAccount(form.accounts.length)
  }

  const handleLogo = file => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Logo must be JPG, PNG or WEBP')
      return
    }
    if (file.size > 1024 * 1024) {
      setError('Logo must be smaller than 1 MB')
      return
    }
    setLogo(file)
    setPreview(URL.createObjectURL(file))
    setRemoveLogo(false)
  }

  const saveCompany = async e => {
    e.preventDefault()
    setError('')
    setNotice('')

    const brandName = form.brandInformation.brandName || form.name
    if (!brandName.trim()) {
      setError('Brand name is required')
      return
    }
    if (!form.brandInformation.industry) {
      setError('Please select industry')
      return
    }
    if (!form.accounts.length) {
      setError('Add at least one account')
      return
    }

    for (const account of form.accounts) {
      if (!account.accountType) {
        setError('Select account type for every assignment')
        return
      }
      if (!account.agreement.startDate || !account.agreement.endDate) {
        setError('Agreement start and end dates are required for every account')
        return
      }
      if (new Date(account.agreement.endDate) < new Date(account.agreement.startDate)) {
        setError('Agreement end date cannot be before start date')
        return
      }
    }

    const payload = {
      ...form,
      name: brandName.trim(),
      brandInformation: {
        ...form.brandInformation,
        brandName: brandName.trim(),
      },
      email: form.email.trim(),
    }

    try {
      setBusy(true)
      const fd = new FormData()
      fd.append('data', JSON.stringify(payload))
      if (logo) fd.append('logo', logo)
      if (removeLogo) fd.append('removeLogo', 'true')

      if (editing) {
        await axios.patch(`${API}/${editing.id}`, fd)
        setNotice('Brand updated successfully')
      } else {
        await axios.post(API, fd)
        setNotice('Brand created successfully')
      }

      setFormOpen(false)
      await loadCompanies()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save brand')
    } finally {
      setBusy(false)
    }
  }

  const deleteCompany = async () => {
    if (!delTarget) return
    try {
      setDelBusy(true)
      await axios.delete(`${API}/${delTarget.id}`)
      setCompanies(prev => prev.filter(c => c.id !== delTarget.id))
      setDelTarget(null)
      setNotice('Brand deleted successfully')
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete brand')
    } finally {
      setDelBusy(false)
    }
  }

  const renderServiceFields = (account, index, service, fields) => {
    const details = account.scopeOfWork.details?.[service] || {}
    return (
      <div className="brand-service-config" key={service}>
        <h4>{service}</h4>
        <div className="brand-fields-grid">
          {fields.map(([label, type, options]) => {
            const key = label
            if (type === 'multi') {
              return (
                <MultiSelect
                  key={key}
                  label={label}
                  options={options}
                  value={details[key] || []}
                  onChange={value => updateServiceDetail(index, service, key, value)}
                />
              )
            }
            return (
              <Field
                key={key}
                label={label}
                type={type}
                options={options}
                value={details[key] ?? ''}
                onChange={value => updateServiceDetail(index, service, key, value)}
              />
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="au-page brand-management-page">
      <div className="au-page-head">
        <div>
          <h1><Building2 size={23} /> Brand & Account Management</h1>
          <p>Manage brands, retainers, project scopes and client information.</p>
        </div>
        <button className="au-primary-btn" onClick={openAdd}>
          <Plus size={17} /> Add Brand
        </button>
      </div>

      {notice && <div className="au-notice">{notice}</div>}
      {error && !formOpen && <div className="au-error">{error}</div>}

      <div className="au-toolbar">
        <div className="au-search">
          <Search size={17} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search brands, email or industry..."
          />
        </div>
        <span className="brand-count">{filtered.length} Brands</span>
      </div>

      {loading ? (
        <div className="au-empty">Loading brands...</div>
      ) : filtered.length === 0 ? (
        <div className="au-empty">
          <Building2 size={32} />
          <h3>No brands found</h3>
          <p>Add a brand to start managing accounts.</p>
          <button className="au-primary-btn" onClick={openAdd}>
            <Plus size={16} /> Add Brand
          </button>
        </div>
      ) : (
        <div className="au-list brand-list">
          {filtered.map(company => (
            <div className="au-card brand-card" key={company.id}>
              <div className="brand-card-logo">
                {company.logo ? (
                  <img src={company.logo} alt={company.name} />
                ) : (
                  <Building2 size={24} />
                )}
              </div>
              <div className="brand-card-main">
                <h3>{company.name}</h3>
                <p>{company.email || 'No brand email'}</p>
                <div className="brand-card-tags">
                  {company.brandInformation?.industry && (
                    <span>{company.brandInformation.industry}</span>
                  )}
                  {company.brandInformation?.sector && (
                    <span>{company.brandInformation.sector}</span>
                  )}
                  <span>{company.accounts?.length || 0} Account(s)</span>
                  {company.accounts?.map((account, i) => (
                    <span key={account._id || i}>
                      {account.accountType} · {account.status || 'Onboarding'}
                    </span>
                  ))}
                </div>
              </div>
              <div className="brand-card-actions">
                <button title="Edit Brand" onClick={() => openEdit(company)}>
                  <Pencil size={17} />
                </button>
                <button className="danger" title="Delete Brand" onClick={() => setDelTarget(company)}>
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {formOpen && (
        <div className="brand-modal-backdrop">
          <div className="brand-modal">
            <div className="brand-modal-head">
              <div>
                <h2>{editing ? 'Edit Brand & Accounts' : 'Add New Brand'}</h2>
                <p>Complete the brand profile, scope and commercial details.</p>
              </div>
              <button type="button" className="brand-close" onClick={() => setFormOpen(false)}>
                <X size={20} />
              </button>
            </div>

            {error && <div className="au-error">{error}</div>}

            <form onSubmit={saveCompany}>
              <Section icon={Building2} title="1. Brand Information">
                <div className="brand-fields-grid">
                  <Field
                    label="Brand Name"
                    value={form.brandInformation.brandName || form.name}
                    required
                    onChange={v => setBrand('brandName', v)}
                  />
                  <Field
                    label="Industry"
                    type="select"
                    value={form.brandInformation.industry}
                    options={INDUSTRIES}
                    required
                    onChange={v => {
                      setBrand('industry', v)
                      setBrand('sector', '')
                    }}
                  />
                  <Field
                    label="Sector"
                    type="select"
                    value={form.brandInformation.sector}
                    options={SECTORS[form.brandInformation.industry] || ['Other']}
                    onChange={v => setBrand('sector', v)}
                  />
                  <Field
                    label="Website / Brand URL"
                    type="url"
                    value={form.brandInformation.website}
                    onChange={v => setBrand('website', v)}
                    placeholder="https://example.com"
                  />
                  <Field
                    label="Brand Contact Email"
                    type="email"
                    value={form.email}
                    onChange={v => setTop('email', v)}
                  />
                </div>
              </Section>

              <Section icon={BriefcaseBusiness} title="2. Scope of Work & Account Assignments">
                <div className="brand-account-toolbar">
                  <p>Each brand can have multiple Retainer and Project assignments.</p>
                  <button type="button" className="brand-add-account" onClick={addAccount}>
                    <Plus size={16} /> Add Account
                  </button>
                </div>

                {form.accounts.map((account, index) => {
                  const services = account.accountType === 'Retainer'
                    ? RETAINER_SERVICES
                    : PROJECT_SERVICES
                  const templates = account.accountType === 'Retainer'
                    ? RETAINER_FIELDS
                    : PROJECT_FIELDS

                  return (
                    <div className="brand-account" key={index}>
                      <div className="brand-account-head">
                        <button
                          type="button"
                          className="brand-account-toggle"
                          onClick={() => setExpandedAccount(expandedAccount === index ? -1 : index)}
                        >
                          <span>
                            <b>Account {index + 1}</b>
                            <small>{account.accountName || account.accountType}</small>
                          </span>
                          {expandedAccount === index ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                        <div className="brand-account-actions">
                          <button type="button" title="Duplicate Account" onClick={() => duplicateAccount(index)}>
                            <Copy size={15} />
                          </button>
                          <button type="button" title="Remove Account" onClick={() => removeAccount(index)}>
                            <X size={16} />
                          </button>
                        </div>
                      </div>

                      {expandedAccount === index && (
                        <div className="brand-account-body">
                          <div className="brand-fields-grid">
                            <Field
                              label="Account Type"
                              type="select"
                              value={account.accountType}
                              options={['Retainer', 'Project']}
                              required
                              onChange={v => updateAccountRoot(index, 'accountType', v)}
                            />
                            <Field
                              label="Account / Assignment Name"
                              value={account.accountName}
                              onChange={v => updateAccountRoot(index, 'accountName', v)}
                              placeholder="e.g. Social Media Retainer / Website Project"
                            />
                            <Field
                              label="Account Status"
                              type="select"
                              value={account.status}
                              options={['Onboarding', 'Active', 'Completed', 'On Hold']}
                              onChange={v => updateAccountRoot(index, 'status', v)}
                            />
                          </div>

                          <h4 className="brand-subtitle">Select Services</h4>
                          <div className="brand-service-options">
                            {services.map(service => (
                              <label className="brand-check" key={service}>
                                <input
                                  type="checkbox"
                                  checked={(account.scopeOfWork.services || []).includes(service)}
                                  onChange={e => toggleService(index, service, e.target.checked)}
                                />
                                {service}
                              </label>
                            ))}
                          </div>

                          {(account.scopeOfWork.services || []).map(service =>
                            renderServiceFields(account, index, service, templates[service] || [
                              ['Deliverables', 'multiline'],
                              ['Quantity', 'number'],
                              ['Scope / Description', 'multiline'],
                            ])
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </Section>

              <Section icon={FileText} title="3. Agreement & Commercial">
                {form.accounts.map((account, index) => (
                  <div className="brand-commercial-account" key={index}>
                    <h4>{account.accountName || `Account ${index + 1}`} — {account.accountType}</h4>
                    <div className="brand-fields-grid">
                      <Field
                        label="Agreement Signing Date"
                        type="date"
                        value={account.agreement.signingDate}
                        onChange={v => updateAccount(index, 'agreement', 'signingDate', v)}
                      />
                      <Field
                        label="Agreement Start Date"
                        type="date"
                        value={account.agreement.startDate}
                        required
                        onChange={v => updateAccount(index, 'agreement', 'startDate', v)}
                      />
                      <Field
                        label="Agreement End Date"
                        type="date"
                        value={account.agreement.endDate}
                        required
                        onChange={v => updateAccount(index, 'agreement', 'endDate', v)}
                      />
                      <Field
                        label="Agreement / PO Number"
                        value={account.agreement.agreementNumber}
                        onChange={v => updateAccount(index, 'agreement', 'agreementNumber', v)}
                      />
                      <Field
                        label="Agreement Document URL"
                        type="url"
                        value={account.agreement.document}
                        onChange={v => updateAccount(index, 'agreement', 'document', v)}
                        placeholder="Secure document link"
                      />
                      {account.accountType === 'Retainer' ? (
                        <>
                          <Field
                            label="Monthly Retainer Fee (₹)"
                            type="number"
                            value={account.commercial.retainerFee}
                            onChange={v => updateAccount(index, 'commercial', 'retainerFee', v)}
                          />
                          <Field
                            label="Billing Frequency"
                            type="select"
                            value={account.commercial.billingFrequency}
                            options={['Monthly', 'Quarterly', 'Annually']}
                            onChange={v => updateAccount(index, 'commercial', 'billingFrequency', v)}
                          />
                          <Field
                            label="Payment Terms"
                            value={account.commercial.paymentTerms}
                            onChange={v => updateAccount(index, 'commercial', 'paymentTerms', v)}
                          />
                        </>
                      ) : (
                        <>
                          <Field
                            label="Total Project Value (₹)"
                            type="number"
                            value={account.commercial.projectValue}
                            onChange={v => updateAccount(index, 'commercial', 'projectValue', v)}
                          />
                          <Field
                            label="Billing Terms"
                            type="select"
                            value={account.commercial.billingTerms}
                            options={['Advance', 'Milestone-based', '50-50', 'Upon Completion']}
                            onChange={v => updateAccount(index, 'commercial', 'billingTerms', v)}
                          />
                          <Field
                            label="Milestone Schedule"
                            type="multiline"
                            value={Array.isArray(account.commercial.milestones)
                              ? account.commercial.milestones.join('\n')
                              : account.commercial.milestones}
                            onChange={v => updateAccount(index, 'commercial', 'milestones', v.split('\n'))}
                            placeholder="Milestone name — amount — due date"
                          />
                        </>
                      )}
                    </div>

                    <h4 className="brand-subtitle">Additional Costs</h4>
                    <div className="brand-fields-grid">
                      {[
                        ['mediaSpend', 'Media Spend (₹)'],
                        ['vendorCosts', 'Third-party Vendor Costs (₹)'],
                        ['productionBudget', 'Production Budget (₹)'],
                        ['influencerPayout', 'Influencer Payout (₹)'],
                        ['otherExpenses', 'Other Expenses (₹)'],
                      ].map(([key, label]) => (
                        <Field
                          key={key}
                          label={label}
                          type="number"
                          value={account.commercial.additionalCosts?.[key]}
                          onChange={v => updateAccount(index, 'commercial', 'additionalCosts', {
                            ...account.commercial.additionalCosts,
                            [key]: v,
                          })}
                        />
                      ))}
                      <Field
                        label="Commercial Notes"
                        type="multiline"
                        value={account.commercial.notes}
                        onChange={v => updateAccount(index, 'commercial', 'notes', v)}
                      />
                    </div>
                  </div>
                ))}
              </Section>

              <Section icon={ShieldCheck} title="4. Statutory & Billing">
                <div className="brand-fields-grid">
                  <Field
                    label="Registered Legal Entity"
                    value={form.statutoryBilling.legalEntity}
                    onChange={v => setNested('statutoryBilling', 'legalEntity', v)}
                  />
                  <Field
                    label="GSTIN"
                    value={form.statutoryBilling.gstin}
                    onChange={v => setNested('statutoryBilling', 'gstin', v.toUpperCase())}
                  />
                  <Field
                    label="PAN"
                    value={form.statutoryBilling.pan}
                    onChange={v => setNested('statutoryBilling', 'pan', v.toUpperCase())}
                  />
                  <Field
                    label="Billing State"
                    type="select"
                    value={form.statutoryBilling.billingState}
                    options={states}
                    onChange={v => setNested('statutoryBilling', 'billingState', v)}
                  />
                  <Field
                    label="Billing Address"
                    type="multiline"
                    value={form.statutoryBilling.billingAddress}
                    onChange={v => setNested('statutoryBilling', 'billingAddress', v)}
                  />
                  <Field
                    label="GST Certificate URL"
                    type="url"
                    value={form.statutoryBilling.gstCertificate}
                    onChange={v => setNested('statutoryBilling', 'gstCertificate', v)}
                    placeholder="Document link"
                  />
                  <Field
                    label="PAN Card URL"
                    type="url"
                    value={form.statutoryBilling.panDocument}
                    onChange={v => setNested('statutoryBilling', 'panDocument', v)}
                    placeholder="Document link"
                  />
                </div>
              </Section>

              <Section icon={Users} title="5. POC Details">
                {['primary', 'secondary'].map(type => (
                  <div className="brand-poc" key={type}>
                    <h4>{type === 'primary' ? 'Primary Contact' : 'Secondary Contact'}</h4>
                    <div className="brand-fields-grid">
                      {[
                        ['fullName', 'Full Name'],
                        ['designation', 'Designation'],
                        ['mobile', 'Mobile'],
                        ['email', 'Email'],
                      ].map(([key, label]) => (
                        <Field
                          key={key}
                          label={label}
                          type={key === 'email' ? 'email' : 'text'}
                          value={form.pocDetails[type][key]}
                          onChange={v => setForm(prev => ({
                            ...prev,
                            pocDetails: {
                              ...prev.pocDetails,
                              [type]: { ...prev.pocDetails[type], [key]: v },
                            },
                          }))}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </Section>

              <Section icon={Users} title="6. Internal Account Ownership">
                <div className="brand-fields-grid">
                  <Field
                    label="Business Development Owner"
                    type="select"
                    value={form.ownership.businessDevelopmentOwner}
                    options={employees.map(e => e.name || e.fullName || e.email)}
                    onChange={v => {
                      const employee = employees.find(e => (e.name || e.fullName || e.email) === v)
                      setNested('ownership', 'businessDevelopmentOwner', employee?._id || employee?.id || v)
                    }}
                  />
                  <Field
                    label="Account Manager / Client Servicing Manager"
                    type="select"
                    value={employees.find(e => String(e._id || e.id) === String(form.ownership.accountManager))?.name
                      || form.ownership.accountManager}
                    options={employees.map(e => e.name || e.fullName || e.email)}
                    onChange={v => {
                      const employee = employees.find(e => (e.name || e.fullName || e.email) === v)
                      setNested('ownership', 'accountManager', employee?._id || employee?.id || v)
                    }}
                  />
                  <Field
                    label="Brand Status"
                    type="select"
                    value={form.ownership.status}
                    options={['Onboarding', 'Active']}
                    onChange={v => setNested('ownership', 'status', v)}
                  />
                  <Field
                    label="Internal Notes"
                    type="multiline"
                    value={form.ownership.internalNotes}
                    onChange={v => setNested('ownership', 'internalNotes', v)}
                  />
                </div>
              </Section>

              <Section icon={FolderOpen} title="7. Brand Assets & Access">
                <div className="brand-fields-grid">
                  <Field
                    label="Brand Guidelines URL"
                    type="url"
                    value={form.brandAssets.brandGuidelines}
                    onChange={v => setNested('brandAssets', 'brandGuidelines', v)}
                  />
                  <Field
                    label="Logo Files URL"
                    type="url"
                    value={form.brandAssets.logoFiles}
                    onChange={v => setNested('brandAssets', 'logoFiles', v)}
                  />
                  <Field
                    label="Brand Assets Folder URL"
                    type="url"
                    value={form.brandAssets.assetsFolderUrl}
                    onChange={v => setNested('brandAssets', 'assetsFolderUrl', v)}
                  />
                  <Field
                    label="Secure Credential Vault Reference"
                    value={form.brandAssets.credentialReference}
                    onChange={v => setNested('brandAssets', 'credentialReference', v)}
                    placeholder="Vault entry / secure credential reference"
                  />
                  <Field
                    label="Shared Communication Group URL"
                    type="url"
                    value={form.brandAssets.communicationGroupUrl}
                    onChange={v => setNested('brandAssets', 'communicationGroupUrl', v)}
                  />
                  <Field
                    label="Project Management Workspace URL"
                    type="url"
                    value={form.brandAssets.projectWorkspaceUrl}
                    onChange={v => setNested('brandAssets', 'projectWorkspaceUrl', v)}
                  />
                </div>
                <p className="brand-security-note">
                  Never enter raw passwords here. Use a secure password vault and store only its reference.
                </p>
              </Section>

              <div className="brand-logo-upload">
                <label>
                  <Upload size={17} />
                  Brand Logo
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={e => handleLogo(e.target.files?.[0])}
                  />
                </label>
                {preview && (
                  <div className="brand-logo-preview">
                    <img src={preview} alt="Brand logo preview" />
                    <button type="button" onClick={() => {
                      setLogo(null)
                      setPreview('')
                      setRemoveLogo(true)
                      if (fileRef.current) fileRef.current.value = ''
                    }}>
                      <X size={14} /> Remove
                    </button>
                  </div>
                )}
                <small>JPG, PNG or WEBP. Maximum 1 MB.</small>
              </div>

              <div className="brand-form-actions">
                <button type="button" className="au-secondary-btn" onClick={() => setFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="au-primary-btn" disabled={busy}>
                  <Save size={17} /> {busy ? 'Saving...' : editing ? 'Update Brand' : 'Create Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {delTarget && (
        <div className="brand-modal-backdrop">
          <div className="brand-delete-modal">
            <h3>Delete Brand?</h3>
            <p>
              Are you sure you want to delete <b>{delTarget.name}</b> and its account assignments?
              This action cannot be undone.
            </p>
            <div className="brand-form-actions">
              <button className="au-secondary-btn" onClick={() => setDelTarget(null)}>
                Cancel
              </button>
              <button className="au-danger-btn" disabled={delBusy} onClick={deleteCompany}>
                <Trash2 size={16} /> {delBusy ? 'Deleting...' : 'Delete Brand'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
