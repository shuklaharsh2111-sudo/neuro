import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { Building2, ImagePlus, Mail, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/adminextra.css'

const api = { withCredentials: true }
const MAX_LOGO = 1024 * 1024
const errMsg = (err, fallback = 'Something went wrong. Is the server running?') =>
  err.response?.data?.message || fallback
const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'C'

const empty = { name: '', email: '' }

export default function AdminCompanies() {
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null) // company being edited, or null for a new one
  const [form, setForm] = useState(empty)
  const [logo, setLogo] = useState(null) // newly picked file
  const [removeLogo, setRemoveLogo] = useState(false)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)

  const [delTarget, setDelTarget] = useState(null)
  const [delBusy, setDelBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/admin/companies', api)
      .then(({ data }) => !cancelled && setCompanies(data))
      .catch((err) => !cancelled && setError(errMsg(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!logo) return undefined
    const url = URL.createObjectURL(logo)
    const t = setTimeout(() => setPreview(url), 0)
    return () => { clearTimeout(t); URL.revokeObjectURL(url) }
  }, [logo])

  const shownPreview = logo ? preview : removeLogo ? '' : editing?.logo || ''

  const resetForm = () => {
    setFormOpen(false)
    setEditing(null)
    setForm(empty)
    setLogo(null)
    setPreview('')
    setRemoveLogo(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const openNew = () => {
    if (formOpen && !editing) return resetForm()
    resetForm()
    setFormOpen(true)
    setError('')
    setNotice('')
  }

  const openEdit = (c) => {
    resetForm()
    setEditing(c)
    setForm({ name: c.name, email: c.email || '' })
    setFormOpen(true)
    setError('')
    setNotice('')
    window.scrollTo?.({ top: 0 })
  }

  const pickLogo = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Logo must be a JPG, PNG or WEBP image')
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

  const clearLogo = () => {
    setLogo(null)
    setPreview('')
    if (editing?.logo) setRemoveLogo(true)
    if (fileRef.current) fileRef.current.value = ''
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const body = new FormData()
      body.append('name', form.name.trim())
      body.append('email', form.email.trim())
      if (logo) body.append('logo', logo)
      if (editing && removeLogo && !logo) body.append('removeLogo', 'true')

      if (editing) {
        const { data } = await axios.patch(`/api/admin/companies/${editing.id}`, body, api)
        setCompanies((list) => list.map((c) => (c.id === data.id ? data : c)).sort((a, b) => a.name.localeCompare(b.name)))
        setNotice(`${data.name} was updated.`)
      } else {
        const { data } = await axios.post('/api/admin/companies', body, api)
        setCompanies((list) => [...list, data].sort((a, b) => a.name.localeCompare(b.name)))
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
      setCompanies((list) => list.filter((x) => x.id !== c.id))
      setNotice(`${c.name} was deleted.`)
    } catch (err) {
      setError(errMsg(err, 'Could not delete company'))
    } finally {
      setDelBusy(false)
      setDelTarget(null)
    }
  }

  const q = query.trim().toLowerCase()
  const shown = useMemo(
    () => companies.filter((c) => !q || `${c.name} ${c.email}`.toLowerCase().includes(q)),
    [companies, q]
  )

  return (
    <div className="admin-window au-page">
      <header className="admin-header">
        <div>
          <h1>Companies</h1>
          <p className="content__date">Add the companies you work with, with their logos.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={openNew}>
          {formOpen && !editing ? <><X size={16} /> Close</> : <><Plus size={16} /> Add Company</>}
        </button>
      </header>

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {formOpen && (
        <form className="au-form" onSubmit={submit}>
          <div className="au-form-head">
            <h3><Building2 size={17} /> {editing ? `Edit ${editing.name}` : 'New Company'}</h3>
            <p>Fields marked * are required.</p>
          </div>
          <div className="au-form-body">
            <div className="au-avatar-pick">
              <div className="ac-logo-preview">
                {shownPreview ? <img src={shownPreview} alt="Logo preview" /> : <span>{initialsOf(form.name)}</span>}
              </div>
              <label className="ac-upload">
                <ImagePlus size={15} /> {shownPreview ? 'Change logo' : 'Upload logo'}
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={pickLogo} hidden />
              </label>
              {shownPreview ? (
                <button type="button" className="ac-link" onClick={clearLogo}>Remove logo</button>
              ) : (
                <small>JPG, PNG or WEBP · max 1 MB</small>
              )}
            </div>
            <div className="au-fields">
              <label className="x-field">
                <span>Company name *</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  maxLength={60}
                  placeholder="e.g. Lumina Creative"
                />
              </label>
              <label className="x-field">
                <span>Company email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="hello@company.com"
                />
              </label>
            </div>
          </div>
          <div className="au-form-actions">
            <button type="button" className="btn" onClick={resetForm} disabled={busy}>Cancel</button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Add Company'}
            </button>
          </div>
        </form>
      )}

      {!loading && companies.length > 0 && (
        <div className="au-toolbar">
          <div className="au-search">
            <Search size={16} className="au-search-icon" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search companies…"
              aria-label="Search companies"
              autoComplete="off"
            />
          </div>
          <span className="au-search-count">
            {q ? `${shown.length} of ${companies.length}` : companies.length} {companies.length === 1 ? 'company' : 'companies'}
          </span>
        </div>
      )}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : companies.length === 0 ? (
        <div className="au-empty">
          <Building2 size={30} />
          <p>No companies yet. Press “Add Company” to create the first one.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="au-empty">
          <Search size={30} />
          <p>No companies match “{query.trim()}”.</p>
        </div>
      ) : (
        <div className="au-list">
          {shown.map((c) => (
            <div key={c.id} className="au-card">
              <div className="au-card-top">
                <div className="au-avatar ac-logo">
                  {c.logo ? <img src={c.logo} alt={`${c.name} logo`} /> : <span>{initialsOf(c.name)}</span>}
                </div>
                <div className="au-id">
                  <h3>{c.name}</h3>
                  <span className="au-role">
                    {c.email ? <><Mail size={12} style={{ verticalAlign: '-1px' }} /> {c.email}</> : 'No email set'}
                  </span>
                </div>
                <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${c.name}`} onClick={() => openEdit(c)}>
                  <Pencil size={15} />
                </button>
                <button type="button" className="icon-btn icon-btn--danger" title="Delete" aria-label={`Delete ${c.name}`} onClick={() => setDelTarget(c)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {delTarget && (
        <div className="modal-overlay" onClick={() => setDelTarget(null)}>
          <div className="modal modal--narrow" onClick={(e) => e.stopPropagation()}>
            <div className="au-ban-head">
              <span><Trash2 size={20} /></span>
              <div>
                <h3>Delete {delTarget.name}?</h3>
                <p>This removes the company and its logo. This cannot be undone.</p>
              </div>
            </div>
            <div className="modal__footer">
              <button type="button" className="btn" onClick={() => setDelTarget(null)} disabled={delBusy}>Cancel</button>
              <button type="button" className="btn btn--danger" onClick={confirmDelete} disabled={delBusy}>
                {delBusy ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
