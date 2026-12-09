import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  Archive,
  Clock,
  Eye,
  Megaphone,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react'
import '../styles/admin.css'
import '../styles/adminusers.css'
import '../styles/adminextra.css'
import { roleLabel } from '../utils/roles'
import AnnouncementModal, { fmtSize } from '../components/AnnouncementModal'
import '../styles/announcementmodal.css'

const api = { withCredentials: true }
const ROLES = ['user', 'hr', 'admin']
const PRIORITIES = ['normal', 'important', 'urgent']
const errMsg = (err, fallback = 'Something went wrong. Is the server running?') =>
  err.response?.data?.message || fallback

const pad = (n) => String(n).padStart(2, '0')
const toLocalInput = (value) => {
  if (!value) return ''
  const d = new Date(value)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const fmtDate = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
    : '—'

const emptyForm = {
  title: '',
  description: '',
  priority: 'normal',
  audienceType: 'everyone',
  audienceRoles: [],
  audienceUsers: [],
  publishAt: '',
  expiresAt: '',
  status: 'published',
  attachments: [],
}
const MAX_FILES = 10
const MAX_MB = 10

// What the announcement is doing right now.
function stateOf(a, now = Date.now()) {
  if (a.status === 'draft') return 'draft'
  if (a.status === 'archived') return 'archived'
  if (new Date(a.publishAt).getTime() > now) return 'scheduled'
  if (a.expiresAt && new Date(a.expiresAt).getTime() <= now) return 'expired'
  return 'live'
}
const STATE_LABEL = { live: 'Live', scheduled: 'Scheduled', draft: 'Draft', archived: 'Archived', expired: 'Expired' }

export default function AdminAnnouncements() {
  const [items, setItems] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [peopleQuery, setPeopleQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [viewing, setViewing] = useState(null)
  const fileInput = useRef(null)

  const [delTarget, setDelTarget] = useState(null)
  const [delBusy, setDelBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // Keep Live / Scheduled / Expired labels fresh while the page stays open.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([axios.get('/api/announcements', api), axios.get('/api/admin/users', api)])
      .then(([a, u]) => {
        if (cancelled) return
        setItems(a.data)
        setUsers(u.data)
      })
      .catch((err) => !cancelled && setError(errMsg(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const toggleIn = (key, value) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value] }))

  const resetForm = () => {
    setFormOpen(false)
    setEditing(null)
    setForm(emptyForm)
    setPeopleQuery('')
  }

  const openNew = () => {
    if (formOpen && !editing) return resetForm()
    resetForm()
    setFormOpen(true)
    setError('')
    setNotice('')
  }

  const openEdit = (a) => {
    setEditing(a)
    setForm({
      title: a.title,
      description: a.description,
      priority: a.priority,
      audienceType: a.audienceType,
      audienceRoles: a.audienceRoles,
      audienceUsers: a.audienceUsers,
      publishAt: toLocalInput(a.publishAt),
      expiresAt: toLocalInput(a.expiresAt),
      status: a.status === 'archived' ? 'archived' : a.status,
      attachments: a.attachments || [],
    })
    setPeopleQuery('')
    setFormOpen(true)
    setError('')
    setNotice('')
  }

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return
    setError('')
    if (form.attachments.length + files.length > MAX_FILES) {
      return setError(`You can attach up to ${MAX_FILES} files.`)
    }
    const tooBig = files.find((f) => f.size > MAX_MB * 1024 * 1024)
    if (tooBig) return setError(`“${tooBig.name}” is larger than ${MAX_MB} MB.`)

    setUploading(true)
    try {
      const uploaded = []
      for (const file of files) {
        const body = new FormData()
        body.append('file', file)
        const { data } = await axios.post('/api/announcements/upload', body, api)
        uploaded.push(data)
      }
      setForm((f) => ({ ...f, attachments: [...f.attachments, ...uploaded] }))
    } catch (err) {
      setError(errMsg(err, 'File upload failed'))
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const removeFile = (url) => setForm((f) => ({ ...f, attachments: f.attachments.filter((x) => x.url !== url) }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    const payload = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : null,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    }
    try {
      if (editing) {
        const { data } = await axios.patch(`/api/announcements/${editing.id}`, payload, api)
        setItems((list) => list.map((x) => (x.id === data.id ? data : x)))
        setNotice('Announcement updated.')
      } else {
        const { data } = await axios.post('/api/announcements', payload, api)
        setItems((list) => [data, ...list])
        setNotice(form.status === 'draft' ? 'Saved as a draft.' : 'Announcement published.')
      }
      resetForm()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (a, status) => {
    setError('')
    setNotice('')
    try {
      const { data } = await axios.patch(`/api/announcements/${a.id}`, { status }, api)
      setItems((list) => list.map((x) => (x.id === data.id ? data : x)))
      setNotice(status === 'published' ? 'Announcement published.' : 'Announcement archived.')
    } catch (err) {
      setError(errMsg(err, 'Could not update announcement'))
    }
  }

  const confirmDelete = async () => {
    const a = delTarget
    setDelBusy(true)
    setError('')
    try {
      await axios.delete(`/api/announcements/${a.id}`, api)
      setItems((list) => list.filter((x) => x.id !== a.id))
      setNotice('Announcement deleted.')
    } catch (err) {
      setError(errMsg(err, 'Could not delete announcement'))
    } finally {
      setDelBusy(false)
      setDelTarget(null)
    }
  }

  const nameOf = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u.name])), [users])
  const audienceText = (a) => {
    if (a.audienceType === 'everyone') return 'Everyone'
    if (a.audienceType === 'roles') return a.audienceRoles.map(roleLabel).join(', ')
    const names = a.audienceUsers.map((id) => nameOf[id]).filter(Boolean)
    return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ') || 'Selected people'
  }

  const q = query.trim().toLowerCase()
  const decorated = useMemo(
    () => items.filter((a) => !q || `${a.title} ${a.description}`.toLowerCase().includes(q)).map((a) => ({ a, state: stateOf(a, now) })),
    [items, q, now]
  )
  const countOf = (s) => decorated.filter((d) => d.state === s).length
  const shown = filter === 'all' ? decorated : decorated.filter((d) => d.state === filter)

  const people = users.filter(
    (u) => u.isActive && (!peopleQuery.trim() || `${u.name} ${u.email}`.toLowerCase().includes(peopleQuery.trim().toLowerCase()))
  )

  return (
    <div className="admin-window au-page">
      <header className="admin-header">
        <div>
          <h1>Announcements</h1>
          <p className="content__date">Share news with everyone, a role or specific people.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={openNew}>
          {formOpen && !editing ? <><X size={16} /> Close</> : <><Plus size={16} /> New Announcement</>}
        </button>
      </header>

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      {formOpen && (
        <form className="au-form" onSubmit={submit}>
          <div className="au-form-head">
            <h3><Megaphone size={17} /> {editing ? 'Edit Announcement' : 'New Announcement'}</h3>
            <p>Fields marked * are required.</p>
          </div>

          <label className="x-field">
            <span>Title *</span>
            <input value={form.title} onChange={(e) => set('title', e.target.value)} required maxLength={200} placeholder="e.g. Office closed on Friday" />
          </label>
          <label className="x-field">
            <span>Description *</span>
            <textarea value={form.description} onChange={(e) => set('description', e.target.value)} required rows={4} maxLength={5000} placeholder="Write the announcement…" />
          </label>

          <div className="x-field anm-up">
            <span>Attachments (optional)</span>
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
              onChange={(e) => addFiles(e.target.files)}
            />
            <button
              type="button"
              className="anm-up-drop"
              onClick={() => fileInput.current?.click()}
              disabled={uploading || form.attachments.length >= MAX_FILES}
            >
              <UploadCloud size={22} />
              <div>
                <strong>{uploading ? 'Uploading…' : 'Click to add files'}</strong>
                <small>Images, PDF or Word · up to {MAX_MB} MB each · max {MAX_FILES} files</small>
              </div>
            </button>
            {form.attachments.length > 0 && (
              <div className="anm-up-list">
                {form.attachments.map((f) => (
                  <div className="anm-up-item" key={f.url}>
                    <Paperclip size={14} />
                    <span title={f.name}>{f.name}</span>
                    {f.size > 0 && <small>{fmtSize(f.size)}</small>}
                    <button type="button" onClick={() => removeFile(f.url)} aria-label={`Remove ${f.name}`}>
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="au-roles">
            <span>Priority</span>
            <div className="au-role-pills">
              {PRIORITIES.map((p) => (
                <label key={p} className={form.priority === p ? 'active' : ''}>
                  <input type="radio" name="priority" checked={form.priority === p} onChange={() => set('priority', p)} />
                  {roleLabel(p)}
                </label>
              ))}
            </div>
          </div>

          <div className="au-roles">
            <span>Who should see it *</span>
            <div className="au-role-pills">
              {[['everyone', 'Everyone'], ['roles', 'By role'], ['users', 'Specific people']].map(([key, label]) => (
                <label key={key} className={form.audienceType === key ? 'active' : ''}>
                  <input type="radio" name="audience" checked={form.audienceType === key} onChange={() => set('audienceType', key)} />
                  {label}
                </label>
              ))}
            </div>

            {form.audienceType === 'roles' && (
              <div className="au-role-pills an-sub">
                {ROLES.map((r) => (
                  <label key={r} className={form.audienceRoles.includes(r) ? 'active' : ''}>
                    <input type="checkbox" checked={form.audienceRoles.includes(r)} onChange={() => toggleIn('audienceRoles', r)} />
                    {roleLabel(r)}s
                  </label>
                ))}
              </div>
            )}

            {form.audienceType === 'users' && (
              <div className="an-people an-sub">
                <input
                  type="search"
                  value={peopleQuery}
                  onChange={(e) => setPeopleQuery(e.target.value)}
                  placeholder="Search people…"
                  aria-label="Search people"
                />
                <div className="an-people-list">
                  {people.length === 0 && <em>No one found</em>}
                  {people.map((u) => (
                    <label key={u.id} className={form.audienceUsers.includes(u.id) ? 'active' : ''}>
                      <input type="checkbox" checked={form.audienceUsers.includes(u.id)} onChange={() => toggleIn('audienceUsers', u.id)} />
                      <span>{u.name}</span>
                      <small>{u.email}</small>
                    </label>
                  ))}
                </div>
                <small>{form.audienceUsers.length} selected</small>
              </div>
            )}
          </div>

          <div className="au-fields">
            <label className="x-field">
              <span>Publish at (leave empty for now)</span>
              <input type="datetime-local" value={form.publishAt} onChange={(e) => set('publishAt', e.target.value)} />
            </label>
            <label className="x-field">
              <span>Expires at (optional)</span>
              <input type="datetime-local" value={form.expiresAt} onChange={(e) => set('expiresAt', e.target.value)} />
            </label>
          </div>

          <div className="au-roles">
            <span>Status</span>
            <div className="au-role-pills">
              {[['published', 'Publish'], ['draft', 'Save as draft'], ...(editing?.status === 'archived' ? [['archived', 'Archived']] : [])].map(([key, label]) => (
                <label key={key} className={form.status === key ? 'active' : ''}>
                  <input type="radio" name="status" checked={form.status === key} onChange={() => set('status', key)} />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <div className="au-form-actions">
            <button type="button" className="btn" onClick={resetForm} disabled={busy}>Cancel</button>
            <button type="submit" className="btn btn--primary" disabled={busy || uploading}>
              {busy ? 'Saving…' : editing ? 'Save changes' : form.status === 'draft' ? 'Save draft' : 'Publish'}
            </button>
          </div>
        </form>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="au-toolbar">
            <div className="au-search">
              <Search size={16} className="au-search-icon" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search announcements…"
                aria-label="Search announcements"
                autoComplete="off"
              />
            </div>
            <span className="au-search-count">{decorated.length} of {items.length}</span>
          </div>
          <div className="au-filters">
            {[['all', 'All', decorated.length], ...['live', 'scheduled', 'draft', 'archived', 'expired'].map((s) => [s, STATE_LABEL[s], countOf(s)])].map(
              ([key, label, n]) => (
                <button key={key} type="button" className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>
                  {label} <em>{n}</em>
                </button>
              )
            )}
          </div>
        </>
      )}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="au-empty">
          <Megaphone size={30} />
          <p>No announcements yet. Press “New Announcement” to write the first one.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="au-empty"><p>Nothing matches this view.</p></div>
      ) : (
        <div className="an-list">
          {shown.map(({ a, state }) => (
            <div key={a.id} className={`an-card an-card--${a.priority}${state === 'live' ? '' : ' an-card--dim'}`}>
              <div className="an-card-top">
                <div className="an-tags">
                  <span className={`an-tag an-tag--${a.priority}`}>{roleLabel(a.priority)}</span>
                  <span className={`an-tag an-tag--${state}`}>{STATE_LABEL[state]}</span>
                </div>
                <div className="an-actions">
                  <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${a.title}`} onClick={() => openEdit(a)}>
                    <Pencil size={15} />
                  </button>
                  {a.status === 'published' ? (
                    <button type="button" className="icon-btn" title="Archive" aria-label={`Archive ${a.title}`} onClick={() => setStatus(a, 'archived')}>
                      <Archive size={15} />
                    </button>
                  ) : (
                    <button type="button" className="icon-btn" title="Publish" aria-label={`Publish ${a.title}`} onClick={() => setStatus(a, 'published')}>
                      <Send size={15} />
                    </button>
                  )}
                  <button type="button" className="icon-btn icon-btn--danger" title="Delete" aria-label={`Delete ${a.title}`} onClick={() => setDelTarget(a)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <h3>{a.title}</h3>
              <p className="an-text">{a.description}</p>
              <div className="an-meta">
                <span><Users size={13} /> {audienceText(a)}</span>
                <span><Clock size={13} /> {fmtDate(a.publishAt)}{a.expiresAt ? ` → ${fmtDate(a.expiresAt)}` : ''}</span>
                <span><Eye size={13} /> Read by {a.readCount}</span>
                {a.attachments?.length > 0 && <span><Paperclip size={13} /> {a.attachments.length} attachment{a.attachments.length > 1 ? 's' : ''}</span>}
                <button type="button" className="an-view" onClick={() => setViewing(a)}>View</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewing && <AnnouncementModal announcement={viewing} onClose={() => setViewing(null)} />}

      {delTarget && (
        <div className="modal-overlay" onClick={() => setDelTarget(null)}>
          <div className="modal modal--narrow" onClick={(e) => e.stopPropagation()}>
            <div className="au-ban-head">
              <span><Trash2 size={20} /></span>
              <div>
                <h3>Delete this announcement?</h3>
                <p>“{delTarget.title}” will be removed for everyone. This cannot be undone.</p>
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
