import { Fragment, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import {
  X,
  RotateCcw,
  FileText,
  Upload,
  MessageSquare,
  Plus,
  Paperclip,
  UserPlus,
  Check,
  ChevronDown,
  Link2,
  Play,
  Eye,
  EyeOff,
  Maximize2,
  Download,
  Crown,
} from 'lucide-react'
import { alignMeta } from './DeliverablesTable'
import FilePreview, { InlinePreview, fileUrl, fmtSize, previewKind } from './FilePreview'
import { getAutoPriority, daysRemaining } from '../data/dashboardData'
import { isManager } from '../utils/roles'

const REMINDER_PRESETS = [
  { value: 'none', label: 'No reminder' },
  { value: 'on_due', label: 'On the finish date' },
  { value: '15m', label: '15 minutes before' },
  { value: '30m', label: '30 minutes before' },
  { value: '60m', label: '60 minutes before' },
  { value: '1d', label: '1 day before' },
  { value: '2d', label: '2 days before' },
  { value: '1w', label: '1 week before' },
  { value: 'custom', label: 'Custom…' },
]
const initials = (name) =>
  name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
// A numbered list of text inputs (1., 2., 3. …) used for deliverables and competitors.
function NumberedList({ items, setItems, placeholder, minRows, addLabel, allowAdd = true, onRemove }) {
  const update = (index, value) =>
    setItems((prev) => prev.map((item, i) => (i === index ? value : item)))
  const remove = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index))
    if (onRemove) onRemove(index)
  }
  return (
    <div className="numbered">
      {items.map((item, index) => (
        <div key={index} className="numbered__row">
          <span className="numbered__n">{index + 1}.</span>
          <input
            value={item}
            onChange={(e) => update(index, e.target.value)}
            placeholder={`${placeholder} ${index + 1}`}
          />
          {items.length > minRows && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => remove(index)}
              aria-label={`Remove ${index + 1}`}
            >
              <X size={14} />
            </button>
          )}
        </div>
      ))}
      {allowAdd && (
        <button type="button" className="link-btn" onClick={() => setItems((prev) => [...prev, ''])}>
          <Plus size={13} /> {addLabel}
        </button>
      )}
    </div>
  )
}
// QC, Management and the Client each review every submitted attachment.
const REVIEWERS = [
  { id: 'qc', label: 'QC' },
  { id: 'mgmt', label: 'Management' },
  { id: 'client', label: 'Client' },
]
function reviewSummary(value = {}) {
  const approved = REVIEWERS.filter((r) => value[r.id] === 'approved')
  const rejected = REVIEWERS.filter((r) => value[r.id] === 'rejected')
  const revision = REVIEWERS.filter((r) => value[r.id] === 'revision')
  if (rejected.length) return { tone: 'bad', text: `Rejected by ${rejected.map((r) => r.label).join(', ')}` }
  if (revision.length) {
    return { tone: 'rev', text: `Revision requested by ${revision.map((r) => r.label).join(', ')}` }
  }
  if (approved.length === REVIEWERS.length) return { tone: 'good', text: 'Approved by all' }
  if (approved.length) {
    return {
      tone: 'mid',
      text: `${approved.length} of ${REVIEWERS.length} approved (${approved.map((r) => r.label).join(', ')})`,
    }
  }
  return { tone: 'none', text: 'Awaiting review' }
}
// Management and the Client can only act once QC has approved the attachment.
const needsQc = (role) => role === 'mgmt' || role === 'client'
function ReviewBar({ value = {}, onChange, myRoles = [], canReview = true }) {
  const summary = reviewSummary(value)
  const statusText = { approved: 'Approved', rejected: 'Rejected', revision: 'Revision', pending: 'Pending' }
  return (
    <div className="review">
      <div className="review__bar" role="img" aria-label={summary.text}>
        {REVIEWERS.map((r) => (
          <span key={r.id} className={`review__seg review__seg--${value[r.id] || 'pending'}`} />
        ))}
      </div>
      <div className={`review__summary review__summary--${summary.tone}`}>{summary.text}</div>
      <div className="review__people">
        {REVIEWERS.map((r) => {
          const state = value[r.id] || 'pending'
          const mine = myRoles.includes(r.id) && canReview
          const waitingForQc = needsQc(r.id) && value.qc !== 'approved'
          return (
            <div
              key={r.id}
              className={`review__person review__person--${state}${mine ? ' review__person--mine' : ''}`}
            >
              <span className="review__name">
                {r.label}
                <small>{mine ? 'You' : statusText[state]}</small>
              </span>
              {mine && waitingForQc && <em className="review__wait">Needs QC approval first</em>}
              {mine && !waitingForQc && (
                <div className="review__btns">
                  <button
                    type="button"
                    className="review__btn review__btn--approve"
                    aria-pressed={state === 'approved'}
                    aria-label={`${r.label}: approve`}
                    title="Approve"
                    onClick={() => onChange(r.id, 'approved')}
                  >
                    <Check size={13} />
                  </button>
                  <button
                    type="button"
                    className="review__btn review__btn--reject"
                    aria-pressed={state === 'rejected'}
                    aria-label={`${r.label}: reject`}
                    title="Reject"
                    onClick={() => onChange(r.id, 'rejected')}
                  >
                    <X size={13} />
                  </button>
                  <button
                    type="button"
                    className="review__btn review__btn--revision"
                    aria-pressed={state === 'revision'}
                    aria-label={`${r.label}: request revision`}
                    title="Request revision"
                    onClick={() => onChange(r.id, 'revision')}
                  >
                    <RotateCcw size={12} /> Revision
                  </button>
                </div>
              )}
              {!mine && state !== 'pending' && (
                <span className={`review__mark review__mark--${state}`}>
                  {state === 'approved' ? <Check size={13} /> : state === 'revision' ? <RotateCcw size={12} /> : <X size={13} />}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
// Attach files and/or paste links. Used for the reference and for every deliverable.
function AttachBox({
  files,
  links,
  setFiles,
  setLinks,
  fileLabel,
  reviews,
  setReviews,
  myRoles,
  canUpload = true,
  canReview = true,
  taskId = null,
  fileMeta = {},
  onUploadFiles = null,
  uploading = false,
  uploadError = '',
  onPreview = null,
}) {
  const [linkText, setLinkText] = useState('')
  // Inline output preview: images start open, everything else starts closed.
  const [shown, setShown] = useState({})
  // A file can be previewed once it is stored on the server, or while it is still only in the browser.
  const canPreview = (item) =>
    item.kind === 'file' && Boolean(fileMeta[item.label]) && Boolean(taskId || fileMeta[item.label].localUrl)
  const isOpen = (item) => {
    if (!canPreview(item)) return false
    return shown[item.key] ?? previewKind(fileMeta[item.label]) === 'image'
  }
  const addLink = () => {
    const raw = linkText.trim()
    if (!raw) return
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
    setLinks((prev) => (prev.includes(url) ? prev : [...prev, url]))
    setLinkText('')
  }
  return (
    <div className="attach">
      {canUpload && (
        <>
          <div className="attach__linkrow">
            {/* Same look as "Add link": click it, pick files, and they upload straight away. */}
            <label className="btn-add btn-add--upload" title={fileLabel}>
              <Upload size={14} /> Upload
              <input
                type="file"
                multiple
                hidden
                aria-label={fileLabel}
                onChange={(e) => {
                  const picked = Array.from(e.target.files)
                  if (onUploadFiles) {
                    onUploadFiles(picked) // real upload: the server stores the file so it can be previewed
                  } else {
                    const names = picked.map((f) => f.name)
                    setFiles((prev) => [...prev, ...names.filter((n) => !prev.includes(n))])
                  }
                  e.target.value = ''
                }}
              />
            </label>
            <input
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addLink()
                }
              }}
              placeholder="Paste a link"
            />
            <button type="button" className="btn-add" onClick={addLink}>
              <Link2 size={14} /> Add link
            </button>
          </div>
        </>
      )}
      {uploading && <p className="attach-uploading">Uploading…</p>}
      {uploadError && (
        <p className="attach-error" role="alert">
          {uploadError}
        </p>
      )}
      {(files.length > 0 || links.length > 0) &&
        (setReviews || onPreview ? (
          <ul className="attach-items">
            {[
              ...[...files]
                .sort((a, b) => Number(previewKind(fileMeta[b]) === 'image') - Number(previewKind(fileMeta[a]) === 'image'))
                .map((name) => ({ key: `f:${name}`, kind: 'file', label: name })),
              ...links.map((url) => ({ key: `l:${url}`, kind: 'link', label: url })),
            ].map((item, idx, all) => (
              <Fragment key={item.key}>
                {item.kind === 'link' && all[idx - 1]?.kind !== 'link' && (
                  <li className="attach-sep" aria-hidden="true">Links</li>
                )}
                <li className="attach-item">
                  <div className="attach-item__row">
                    {item.kind === 'file' ? <Paperclip size={13} /> : <Link2 size={13} />}
                    {item.kind === 'file' ? (
                      canPreview(item) && onPreview ? (
                        <button
                          type="button"
                          className="attach-item__name"
                          title="Preview"
                          onClick={() => onPreview(item.label)}
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className="attach-item__name">{item.label}</span>
                      )
                    ) : (
                      <a className="attach-item__name" href={item.label} target="_blank" rel="noreferrer">
                        {item.label.replace(/^https?:\/\//i, '')}
                      </a>
                    )}
                    {canPreview(item) && (
                      <>
                        <span className="attach-item__size">{fmtSize(fileMeta[item.label].size)}</span>
                        <button
                          type="button"
                          className="attach-item__act"
                          title={isOpen(item) ? 'Hide output preview' : 'Show output preview'}
                          aria-label={`${isOpen(item) ? 'Hide' : 'Show'} preview of ${item.label}`}
                          aria-pressed={isOpen(item)}
                          onClick={() => setShown((prev) => ({ ...prev, [item.key]: !isOpen(item) }))}
                        >
                          {isOpen(item) ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        {onPreview && (
                          <button
                            type="button"
                            className="attach-item__act"
                            title="Open full preview"
                            aria-label={`Open full preview of ${item.label}`}
                            onClick={() => onPreview(item.label)}
                          >
                            <Maximize2 size={14} />
                          </button>
                        )}
                        <a
                          className="attach-item__act"
                          href={fileUrl(taskId, fileMeta[item.label], true)}
                          download={fileMeta[item.label].localUrl ? item.label : undefined}
                          title="Download"
                          aria-label={`Download ${item.label}`}
                        >
                          <Download size={15} />
                        </a>
                      </>
                    )}
                    {canUpload && (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remove ${item.label}`}
                        onClick={() => {
                          if (item.kind === 'file') setFiles((prev) => prev.filter((n) => n !== item.label))
                          else setLinks((prev) => prev.filter((u) => u !== item.label))
                          setReviews?.((prev) => {
                            const next = { ...prev }
                            delete next[item.key]
                            return next
                          })
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  {setReviews && (
                    <ReviewBar
                      myRoles={myRoles}
                      canReview={canReview}
                      value={(reviews || {})[item.key]}
                      onChange={(who, status) =>
                        setReviews((prev) => {
                          const cur = { ...(prev[item.key] || {}) }
                          if (cur[who] === status) delete cur[who]
                          else cur[who] = status
                          return { ...prev, [item.key]: cur }
                        })
                      }
                    />
                  )}
                  {isOpen(item) && (
                    <InlinePreview
                      taskId={taskId}
                      meta={fileMeta[item.label]}
                      name={item.label}
                      onExpand={() => onPreview?.(item.label)}
                    />
                  )}
                </li>
              </Fragment>
            ))}
          </ul>
        ) : (
          <ul className="chip-list">
            {files.map((name) => (
              <li key={`f-${name}`} className="chip">
                <Paperclip size={12} />
                <span>{name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((n) => n !== name))}
                  aria-label={`Remove ${name}`}
                >
                  <X size={12} />
                </button>
              </li>
            ))}
            {links.map((url) => (
              <li key={`l-${url}`} className="chip">
                <Link2 size={12} />
                <a href={url} target="_blank" rel="noreferrer">
                  {url.replace(/^https?:\/\//i, '')}
                </a>
                <button
                  type="button"
                  onClick={() => setLinks((prev) => prev.filter((u) => u !== url))}
                  aria-label={`Remove ${url}`}
                >
                  <X size={12} />
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  )
}
// Files attached to a Brief field (the description). Before the task is saved they only exist in the
// browser (previewed from a local URL); they are uploaded as soon as the task is created.
function useBriefFiles({ route, field, initFiles, initMeta, taskId, onSaved }) {
  const [files, setFiles] = useState(initFiles)
  const [meta, setMeta] = useState(initMeta) // name -> stored file details
  const [status, setStatus] = useState({ uploading: false, error: '' })
  const pending = useRef({}) // name -> { file, url }
  // Forget the details of files that were removed from the list.
  useEffect(() => {
    const keep = new Set(files)
    setMeta((prev) => {
      const gone = Object.keys(prev).filter((n) => !keep.has(n))
      if (!gone.length) return prev
      const next = { ...prev }
      gone.forEach((n) => delete next[n])
      return next
    })
    for (const [n, p] of Object.entries(pending.current)) {
      if (keep.has(n)) continue
      URL.revokeObjectURL(p.url)
      delete pending.current[n]
    }
  }, [files])
  useEffect(() => () => Object.values(pending.current).forEach((p) => URL.revokeObjectURL(p.url)), [])
  const upload = async (picked) => {
    if (!picked.length) return
    if (!taskId) {
      const names = [...files]
      const added = {}
      for (const file of picked) {
        const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')) : ''
        const base = ext ? file.name.slice(0, -ext.length) : file.name
        let name = file.name
        for (let n = 2; names.includes(name); n += 1) name = `${base} (${n})${ext}`
        names.push(name)
        const url = URL.createObjectURL(file)
        pending.current[name] = { file, url }
        added[name] = { id: `local:${name}`, ext: ext.toLowerCase(), mime: file.type || '', size: file.size, localUrl: url }
      }
      setFiles(names)
      setMeta((prev) => ({ ...prev, ...added }))
      return
    }
    setStatus({ uploading: true, error: '' })
    for (const file of picked) {
      const form = new FormData()
      form.append('file', file)
      try {
        const { data } = await axios.post(`/api/tasks/${taskId}/${route}`, form, { withCredentials: true })
        const stored = data.task[field]?.fileMeta?.[data.name]
        setFiles((prev) => (prev.includes(data.name) ? prev : [...prev, data.name]))
        setMeta((prev) => ({ ...prev, [data.name]: stored }))
        onSaved?.()
      } catch (err) {
        setStatus({
          uploading: false,
          error: `${file.name}: ${err.response?.data?.message || 'Upload failed. Please try again.'}`,
        })
        return
      }
    }
    setStatus({ uploading: false, error: '' })
  }
  // Send the files picked before the task existed. Returns the stored details by name.
  const uploadPending = async (newTaskId) => {
    const stored = {}
    const failed = []
    for (const [name, { file, url }] of Object.entries(pending.current)) {
      const form = new FormData()
      form.append('file', file, name)
      try {
        const { data } = await axios.post(`/api/tasks/${newTaskId}/${route}`, form, { withCredentials: true })
        stored[data.name] = data.task[field]?.fileMeta?.[data.name]
        URL.revokeObjectURL(url)
        delete pending.current[name]
      } catch (err) {
        failed.push(`${name}: ${err.response?.data?.message || 'Upload failed.'}`)
      }
    }
    if (Object.keys(stored).length) setMeta((prev) => ({ ...prev, ...stored }))
    return { failed }
  }
  const hasPending = () => Object.keys(pending.current).length > 0
  return { files, setFiles, meta, status, upload, uploadPending, hasPending }
}
const STATUS_LABEL = {
  new: 'New',
  in_progress: 'Work in Progress',
  completed: 'Completed',
  approved: 'Approved',
}
const EMPTY_SUB = { files: [], links: [], fileMeta: {}, reviews: {}, comments: {} }
const padTo = (list, n) => {
  const out = [...list]
  while (out.length < n) out.push('')
  return out
}
// Starting values for the form: blank for a new task, the saved values for an existing one.
function initialFrom(task) {
  const deliverables = padTo(task?.deliverables || [], 1)
  const submissions = {}
    ; (task?.submissions || []).forEach((s, i) => {
      submissions[i] = {
        files: s.files || [],
        links: s.links || [],
        fileMeta: s.fileMeta || {},
        reviews: s.reviews || {},
        comments: s.comments || {},
      }
    })
  const comments = task?.comments || []
  const memberIds = task?.members || []
  return {
    title: task?.title || '',
    objective: task?.objective || '',
    taskType: task?.taskType?.service ? `${task.taskType.service}|${task.taskType.platform || ''}` : '',
    status: task?.status || 'new',
    dueDate: task?.dueDate || '',
    members: [
      ...(task?.superAdmin ? [{ id: 'superadmin', name: 'Super Admin' }] : []),
      ...(task?.people || [])
        .filter((p) => memberIds.includes(p.id))
        .map((p) => ({ id: p.id, name: p.name })),
    ],
    description: task?.description || '',
    descriptionFiles: task?.descriptionFiles?.files || [],
    descriptionLinks: task?.descriptionFiles?.links || [],
    descriptionMeta: task?.descriptionFiles?.fileMeta || {},
    references: task?.references?.files || [],
    referenceLinks: task?.references?.links || [],
    referenceMeta: task?.references?.fileMeta || {},
    deliverables,
    deliverableMeta: alignMeta(task?.deliverableMeta, deliverables.length),
    submissions,
    comments,
    snapshot: JSON.stringify({
      s: deliverables.map((_, i) => submissions[i] || EMPTY_SUB),
      comments,
    }),
  }
}
export default function NewTaskModal({ user, company, task, onClose, onSaved, readOnly = false }) {
  const isEdit = Boolean(task)
  const [init] = useState(() => initialFrom(task))
  // Brief
  const [title, setTitle] = useState(init.title)
  const [objective, setObjective] = useState(init.objective)
  const [status, setStatus] = useState(init.status)
  const [taskType, setTaskType] = useState(init.taskType) // 'service|platform'
  const [scope, setScope] = useState(null) // the brand's Scope of Work; null while loading
  const [scopeError, setScopeError] = useState('')
  const brandId = company?.id || task?.company
  useEffect(() => {
    if (!brandId) return undefined
    let cancelled = false
    axios
      .get(`/api/companies/${brandId}/scope`, { withCredentials: true })
      .then(({ data }) => { if (!cancelled) setScope(data) })
      .catch(() => { if (!cancelled) setScopeError('Could not load the scope of work. Close and try again.') })
    return () => { cancelled = true }
  }, [brandId])
  const typeOptions = (scope || []).map((s) => `${s.service}|${s.platform}`)
  // A saved type that has since left the scope stays visible.
  if (init.taskType && !typeOptions.includes(init.taskType)) typeOptions.push(init.taskType)
  const typeLabel = (value) => value.split('|').filter(Boolean).join(' · ')
  const departmentsOf = (value) => (scope || []).find((s) => `${s.service}|${s.platform}` === value)?.departments || []
  // The saved task's verification list; refreshed from every server reply.
  const [flow, setFlow] = useState(task?.departments || [])
  const [savedType, setSavedType] = useState(init.taskType)
  const sync = (saved) => {
    setStatus(saved.status)
    setSavedType(saved.taskType?.service ? `${saved.taskType.service}|${saved.taskType.platform || ''}` : '')
    setFlow(saved.departments || [])
  }
  // TAT: how many days this type of task usually takes (set in the brand's Scope of Work).
  const tat = (scope || []).find((s) => `${s.service}|${s.platform}` === taskType)?.tat || 0
  // Days allowed: counted from today for a new task, from its creation day for a saved one.
  const startDay = task?.createdAt ? daysRemaining(new Date(task.createdAt).toLocaleDateString('en-CA')) : 0
  const tooShort = Boolean(tat && dueDate) && daysRemaining(dueDate) - startDay < tat
  const suggestedDate = () => {
    const d = new Date()
    d.setDate(d.getDate() + startDay + tat)
    return d.toLocaleDateString('en-CA') // local YYYY-MM-DD
  }
  const [dueDate, setDueDate] = useState(init.dueDate)
  const [panel, setPanel] = useState(null) // 'due' | 'members' | null: one open at a time
  const [members, setMembers] = useState(init.members)
  const [description, setDescription] = useState(init.description)
  const [references, setReferences] = useState(init.references)
  const [referenceLinks, setReferenceLinks] = useState(init.referenceLinks)
  const [referenceMeta, setReferenceMeta] = useState(init.referenceMeta) // name -> stored file details
  const [refStatus, setRefStatus] = useState({ uploading: false, error: '' })
  // Reference files picked before the task is saved: name -> { file, url }. They are previewed from the
  // browser and uploaded as soon as the task is created.
  const pendingRefs = useRef({})
  const [deliverables, setDeliverables] = useState(init.deliverables)
  const [deliverableMeta, setDeliverableMeta] = useState(init.deliverableMeta)
  const [errors, setErrors] = useState({}) // Brief fields that are required but empty
  const [started, setStarted] = useState(false)
  const [taskId, setTaskId] = useState(task?.id ?? null)
  const [savedNote, setSavedNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [teamMembers, setTeamMembers] = useState([])
  // Saved task: its own department list. New task or a changed type: preview from the scope.
  const steps = taskId && taskType === savedType ? flow : departmentsOf(taskType).map((name) => ({ name }))
  const managersOf = (dept) =>
    teamMembers.filter((m) => m.managesDepartment?.toLowerCase() === dept.toLowerCase())
  // With departments on the task type, offer only their managers. People already on the task stay
  // listed so they can be removed. With no department (or no manager for any), offer everyone.
  const deptManagers = departmentsOf(taskType).flatMap(managersOf)
  const myDept = String(user?.department || '').trim().toLowerCase()
  // A manager whose department is on the task can also bring in their own team.
  const leadsStep = isManager(user) && departmentsOf(taskType).some((d) => d.toLowerCase() === myDept)
  const memberOptions = deptManagers.length || leadsStep
    ? teamMembers.filter((m) => deptManagers.includes(m) || (leadsStep && m.manager === user.id) ||
        members.some((x) => x.id === m.id))
    : teamMembers
  // Only the creator, Client Servicing and admins change task details.
  const isAdmin = ['admin', 'superadmin'].includes(user?.role)
  const canEdit = !task || isAdmin || myDept === 'client servicing' || String(task.createdBy) === String(user?.id)
  // Whose turn it is, and whether Client Servicing QC is still locked.
  const turn = flow.find((d) => !d.verified)?.name || ''
  const qcLocked = flow.length > 0 &&
    (Boolean(turn) || !(isAdmin || myDept === 'client servicing'))
  // The department step that is waiting now, and what this person may do with it.
  const step = taskId && taskType === savedType ? flow.find((d) => !d.verified) : null
  const leadsNow = Boolean(step) && (isAdmin || (isManager(user) && step.name.toLowerCase() === myDept))
  const myTeam = teamMembers.filter((m) => m.manager === user?.id)
  const teamError = flow.length > 0 && !step
    ? 'Every department has already approved this task.'
    : step && !leadsNow ? `This task is with ${step.name} now.`
      : !myTeam.length ? 'No team member is there.' : ''
  const workDone = ['completed', 'approved'].includes(status)
  const myRoles = [
    !qcLocked && 'qc',
    user?.role === 'admin' && 'mgmt',
    (!flow.length || isAdmin || myDept === 'client servicing') && 'client',
  ].filter(Boolean)
  // Attachments on the description (client's brief): upload button + preview, like the reference files.
  const desc = useBriefFiles({
    route: 'description-files',
    field: 'descriptionFiles',
    initFiles: init.descriptionFiles,
    initMeta: init.descriptionMeta,
    taskId,
    onSaved,
  })
  const [descriptionLinks, setDescriptionLinks] = useState(init.descriptionLinks)
  // Work submission: attachments and links per deliverable (keyed by deliverable index)
  const [submissions, setSubmissions] = useState(init.submissions)
  // Comments
  const [comments, setComments] = useState(init.comments)
  const [commentText, setCommentText] = useState('')
  // People who can be added to the task come from the backend.
  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/tasks/team', { withCredentials: true })
      .then(({ data }) => {
        if (!cancelled) setTeamMembers(data)
      })
      .catch(() => { })
    return () => {
      cancelled = true
    }
  }, [])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // Task owner / creator / admin may assign interns on any deliverable;
  // everyone else only on the deliverables they own. (A task not saved yet is yours.)
  const isLead =
    !task || user?.role === 'admin' || task.assignedTo === user?.id || task.createdBy === user?.id
  const nameOf = (id) => teamMembers.find((m) => m.id === id)?.name || ''
  const todayKey = new Date().toISOString().slice(0, 10)
  // ---- real uploads + preview (Work Submission) ----
  const [preview, setPreview] = useState(null) // { files: [{name, meta}], index }
  const [uploading, setUploading] = useState({ index: null, error: '' })
  const openPreview = (i, name) => {
    const sub = getSub(i)
    const files = sub.files.filter((n) => sub.fileMeta?.[n]).map((n) => ({ name: n, meta: sub.fileMeta[n] }))
    const index = Math.max(0, files.findIndex((f) => f.name === name))
    if (files.length) setPreview({ files, index })
  }
  const uploadFiles = async (i, picked) => {
    if (!picked.length || !taskId) return
    setUploading({ index: i, error: '' })
    for (const file of picked) {
      const form = new FormData()
      form.append('deliverable', String(i))
      form.append('file', file)
      try {
        const { data } = await axios.post(`/api/tasks/${taskId}/files`, form, { withCredentials: true })
        const real = data.task.submissions?.[i] || {}
        setSubmissions((prev) => {
          const cur = prev[i] || { files: [], links: [], fileMeta: {}, reviews: {}, comments: {} }
          return {
            ...prev,
            [i]: {
              ...cur,
              files: cur.files.includes(data.name) ? cur.files : [...cur.files, data.name],
              fileMeta: { ...(cur.fileMeta || {}), [data.name]: real.fileMeta?.[data.name] },
            },
          }
        })
        sync(data.task)
        onSaved?.()
      } catch (err) {
        setUploading({
          index: i,
          error: `${file.name}: ${err.response?.data?.message || 'Upload failed. Please try again.'}`,
        })
        return
      }
    }
    setUploading({ index: null, error: '' })
  }
  // ---- reference files (Brief) ----
  // Forget the details of reference files that were removed from the list.
  useEffect(() => {
    const keep = new Set(references)
    setReferenceMeta((prev) => {
      const gone = Object.keys(prev).filter((n) => !keep.has(n))
      if (!gone.length) return prev
      const next = { ...prev }
      gone.forEach((n) => delete next[n])
      return next
    })
    for (const [n, p] of Object.entries(pendingRefs.current)) {
      if (keep.has(n)) continue
      URL.revokeObjectURL(p.url)
      delete pendingRefs.current[n]
    }
  }, [references])
  useEffect(
    () => () => Object.values(pendingRefs.current).forEach((p) => URL.revokeObjectURL(p.url)),
    []
  )
  const uploadReferenceFiles = async (picked) => {
    if (!picked.length) return
    if (!taskId) {
      // Not saved yet: keep the files here so they can be previewed now and uploaded on save.
      const names = [...references]
      const added = {}
      for (const file of picked) {
        const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')) : ''
        const base = ext ? file.name.slice(0, -ext.length) : file.name
        let name = file.name
        for (let n = 2; names.includes(name); n += 1) name = `${base} (${n})${ext}`
        names.push(name)
        const url = URL.createObjectURL(file)
        pendingRefs.current[name] = { file, url }
        added[name] = { id: `local:${name}`, ext: ext.toLowerCase(), mime: file.type || '', size: file.size, localUrl: url }
      }
      setReferences(names)
      setReferenceMeta((prev) => ({ ...prev, ...added }))
      return
    }
    setRefStatus({ uploading: true, error: '' })
    for (const file of picked) {
      const form = new FormData()
      form.append('file', file)
      try {
        const { data } = await axios.post(`/api/tasks/${taskId}/reference-files`, form, { withCredentials: true })
        const meta = data.task.references?.fileMeta?.[data.name]
        setReferences((prev) => (prev.includes(data.name) ? prev : [...prev, data.name]))
        setReferenceMeta((prev) => ({ ...prev, [data.name]: meta }))
        onSaved?.()
      } catch (err) {
        setRefStatus({
          uploading: false,
          error: `${file.name}: ${err.response?.data?.message || 'Upload failed. Please try again.'}`,
        })
        return
      }
    }
    setRefStatus({ uploading: false, error: '' })
  }
  // Send the reference files picked before the task existed. Returns the stored details by name.
  const uploadPendingReferences = async (newTaskId) => {
    const stored = {}
    const failed = []
    for (const [name, { file, url }] of Object.entries(pendingRefs.current)) {
      const form = new FormData()
      form.append('file', file, name)
      try {
        const { data } = await axios.post(`/api/tasks/${newTaskId}/reference-files`, form, { withCredentials: true })
        stored[data.name] = data.task.references?.fileMeta?.[data.name]
        URL.revokeObjectURL(url)
        delete pendingRefs.current[name]
      } catch (err) {
        failed.push(`${name}: ${err.response?.data?.message || 'Upload failed.'}`)
      }
    }
    return { stored, failed }
  }
  const openReferencePreview = (name) => {
    const files = references.filter((n) => referenceMeta[n]).map((n) => ({ name: n, meta: referenceMeta[n] }))
    const index = Math.max(0, files.findIndex((f) => f.name === name))
    if (files.length) setPreview({ files, index })
  }
  const openDescriptionPreview = (name) => {
    const files = desc.files.filter((n) => desc.meta[n]).map((n) => ({ name: n, meta: desc.meta[n] }))
    const index = Math.max(0, files.findIndex((f) => f.name === name))
    if (files.length) setPreview({ files, index })
  }
  const togglePanel = (name) => setPanel((cur) => (cur === name ? null : name))
  const getSub = (i) => submissions[i] || { files: [], links: [], fileMeta: {}, reviews: {}, comments: {} }
  const setSubField = (i, field) => (updater) =>
    setSubmissions((prev) => {
      const cur = prev[i] || { files: [], links: [], fileMeta: {}, reviews: {}, comments: {} }
      const next = typeof updater === 'function' ? updater(cur[field]) : updater
      return { ...prev, [i]: { ...cur, [field]: next } }
    })
  // Keep attachments aligned when a deliverable is removed.
  const shiftSubmissions = (removed) =>
    setSubmissions((prev) => {
      const out = {}
      Object.keys(prev).forEach((k) => {
        const n = Number(k)
        if (n < removed) out[n] = prev[k]
        else if (n > removed) out[n - 1] = prev[k]
      })
      return out
    })
  const toggleMember = (member) =>
    setMembers((prev) =>
      prev.some((x) => x.id === member.id) ? prev.filter((x) => x.id !== member.id) : [...prev, member]
    )
  const addComment = () => {
    const text = commentText.trim()
    if (!text) return
    setComments((prev) => [
      ...prev,
      {
        id: Date.now(),
        author: user.name,
        text,
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      },
    ])
    setCommentText('')
  }

  // Removing a deliverable also removes its uploads and its saved owner, so the rest stay lined up.
  const removeDeliverableData = (index) => {
    shiftSubmissions(index)
    setDeliverableMeta((prev) => prev.filter((_, i) => i !== index))
  }

  const submissionList = () => deliverables.map((_, i) => getSub(i))
  const briefFields = () => ({
    title: title.trim(),
    objective,
    taskType: { service: taskType.split('|')[0] || '', platform: taskType.split('|')[1] || '' },
    description,
    dueDate,
    members: members.filter((m) => m.id !== 'superadmin').map((m) => m.id),
    superAdmin: members.some((m) => m.id === 'superadmin'),
    references: { files: references, links: referenceLinks },
    descriptionFiles: { files: desc.files, links: descriptionLinks },
    deliverables,
    deliverableMeta: alignMeta(deliverableMeta, deliverables.length),
  })

  // Required in the Brief: title, finish date, members, objective, description and at least one deliverable.
  // Reference (files + links) and competitors are optional.
  const validateBrief = () => {
    const found = {}
    if (!title.trim()) found.title = 'Please enter a task title.'
    if (!taskType && typeOptions.length) found.taskType = 'Select a task type.'
    if (!dueDate) found.dueDate = 'Pick a finish date.'
    if (!members.length) found.members = 'Assign at least one member.'
    if (!isEdit && !objective.trim()) found.objective = 'Add the objective.'
    if (!description.trim()) found.description = 'Add a description.'
    if (!deliverables.some((d) => d.trim())) found.deliverables = 'Add at least one deliverable.'
    return found
  }
  const checkBrief = () => {
    const found = validateBrief()
    setErrors(found)
    if (!Object.keys(found).length) return true
    if (found.members) setPanel('members')
    return false
  }
  // Once the person starts fixing the fields, clear each message as soon as its field is filled in.
  useEffect(() => {
    if (Object.keys(errors).length) setErrors(validateBrief())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, objective, taskType, dueDate, members, description, deliverables])

  const [teamOpen, setTeamOpen] = useState(false)
  const stepAction = async (path, body) => {
    setSaveError('')
    try {
      const { data } = await axios.post(`/api/tasks/${taskId}/${path}`, body, { withCredentials: true })
      sync(data)
      const ids = new Set((data.memberIds || data.members || []).map((x) => String(x?.id || x)))
      const added = teamMembers.filter((m) => ids.has(m.id) && !members.some((x) => x.id === m.id))
      if (added.length) setMembers([...members, ...added.map((m) => ({ id: m.id, name: m.name }))])
      setTeamOpen(false)
      onSaved?.()
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not update the task. Please try again.')
    }
  }

  // Existing task: save the Brief changes (status included).
  const saveChanges = async () => {
    if (!checkBrief()) return
    setSaveError('')
    setSavedNote('')
    setSaving(true)
    try {
      const { data } = await axios.patch(`/api/tasks/${taskId}`, briefFields(), { withCredentials: true })
      sync(data)
      setSavedNote('Changes saved.')
      onSaved?.()
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not save the changes. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  // "Start task" (top right): saves the Brief, then moves the task from New to Work in Progress.
  // A task that is not saved yet is added first.
  // "Start task": New -> Work in Progress (the server may move it further if work is already done).
  const startTask = async () => {
    if (!taskId) return startWork(true)
    if (!checkBrief()) return
    setSaveError('')
    setSaving(true)
    try {
      await axios.patch(`/api/tasks/${taskId}`, briefFields(), { withCredentials: true })
      const { data } = await axios.post(`/api/tasks/${taskId}/start`, {}, { withCredentials: true })
      sync(data)
      onSaved?.()
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not start the task. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  // Saves the task to the backend. The work-submission and comment boxes keep saving
  // automatically afterwards (see the effect below).
  const startWork = async (andStart = false) => {
    if (!checkBrief()) return
    setSaveError('')
    setSaving(true)
    try {
      const { data } = await axios.post(
        '/api/tasks',
        {
          ...briefFields(),
          company: company?.id,
          submissions: submissionList(),
          comments,
        },
        { withCredentials: true }
      )
      sync(data)
      setLastSaved(JSON.stringify({ s: submissionList(), comments })) // what was just saved
      if (Object.keys(pendingRefs.current).length) {
        const { stored, failed } = await uploadPendingReferences(data.id)
        setReferenceMeta((prev) => ({ ...prev, ...stored }))
        if (failed.length) setSaveError(`Task saved, but a reference file could not be uploaded. ${failed.join(' ')}`)
      }
      if (desc.hasPending()) {
        const { failed } = await desc.uploadPending(data.id)
        if (failed.length) setSaveError(`Task saved, but a description attachment could not be uploaded. ${failed.join(' ')}`)
      }
      setTaskId(data.id)
      setStarted(true)
      if (andStart) {
        const res = await axios.post(`/api/tasks/${data.id}/start`, {}, { withCredentials: true })
        sync(res.data)
      }
      onSaved?.()
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not save the task. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  // After the task exists, save changes to submissions, reviews and comments as they happen.
  const [lastSaved, setLastSaved] = useState(isEdit ? init.snapshot : null)
  const extrasSnapshot = JSON.stringify({ s: submissionList(), comments })
  useEffect(() => {
    if (!taskId) return undefined
    if (extrasSnapshot === lastSaved) return undefined
    const timer = setTimeout(async () => {
      try {
        const { s, comments: savedComments } = JSON.parse(extrasSnapshot)
        const { data } = await axios.patch(
          `/api/tasks/${taskId}`,
          { submissions: s, comments: savedComments },
          { withCredentials: true }
        )
        sync(data) // attachments / approvals can move the task to Completed or Approved
        // The server ignores uploads/approvals this person is not allowed to make.
        // If it changed anything, show what it really saved.
        const norm = (x = {}) => ({
          files: x.files || [],
          links: x.links || [],
          reviews: Object.fromEntries(
            Object.entries(x.reviews || {}).map(([k, v]) => [k, ['qc', 'mgmt', 'client'].filter((r) => v?.[r]).map((r) => `${r}:${v[r]}`)])
          ),
        })
        const sent = JSON.stringify(s.map(norm))
        const real = (data.submissions || []).slice(0, s.length)
        while (real.length < s.length) real.push({})
        if (JSON.stringify(real.map(norm)) !== sent) {
          const map = {}
          real.forEach((sub, i) => {
            map[i] = {
              files: sub.files || [],
              links: sub.links || [],
              fileMeta: sub.fileMeta || {},
              reviews: sub.reviews || {},
              comments: sub.comments || {},
            }
          })
          setSubmissions(map)
          setLastSaved(JSON.stringify({ s: real.map((_, i) => map[i]), comments: savedComments }))
        } else {
          setLastSaved(extrasSnapshot)
        }
        setSaveError('')
        onSaved?.()
      } catch (err) {
        setSaveError(err.response?.data?.message || 'Could not save your latest changes.')
      }
    }, 600)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, extrasSnapshot, lastSaved])

  // Shown in the Brief header: gone once the work is completed, like on the task cards.
  const headerPriority = getAutoPriority(dueDate, status)
  // Every required field filled (and the scope loaded, so we know whether a task type is needed).
  const readyToStart =
    Boolean(objective.trim()) && (!brandId || scope !== null) && !Object.keys(validateBrief()).length

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className={`modal${taskId ? '' : ' modal--compact'}`}
        role="dialog"
        aria-modal="true"
        aria-label="New task"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h2>{readOnly ? 'Task' : isEdit ? 'Edit Task' : 'New Task'}{company ? ` · ${company.name}` : ''}</h2>
          <div className="modal__header-actions">
            {!readOnly && status === 'new' && (
              <button
                type="button"
                className="btn-start-task"
                onClick={startTask}
                disabled={saving || !readyToStart}
                title={readyToStart ? 'Start task' : 'Fill in all required fields first'}
              >
                <Play size={13} /> Start task
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={20} />
            </button>
          </div>
        </div>
        {/* A disabled fieldset switches off every control inside it; the close button stays outside. */}
        <fieldset disabled={readOnly} style={{ display: 'contents' }}>
          <div className={`modal__boxes${taskId ? '' : ' modal__boxes--single'}`}>
            {/* ---------------- Brief ---------------- */}
            <section className="modal-box modal-box--wide">
              <h3 className="modal-box__title">
                <FileText size={16} /> Brief
                <span className="brief-badges">
                  {headerPriority && (
                    <span
                      className="auto-priority__badge"
                      style={{ '--p': headerPriority.color }}
                      title="Priority (automatic)"
                    >
                      <i /> {headerPriority.label}
                    </span>
                  )}
                  <span className={`status-pill status-pill--${status}`} title="Status">
                    {STATUS_LABEL[status]}
                  </span>
                </span>
            </h3>

            <div className="brief">
              <div className="brief__col">
                <fieldset disabled={!canEdit} style={{ display: 'contents' }}>
                {/* 1. Task title */}
                <label className="field">
                  <input
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value)
                    }}
                    placeholder="Task title *"
                    className={errors.title ? 'input--error' : ''}
                  />
                  {errors.title && <em className="field__error">{errors.title}</em>}
                </label>

                {/* Task type, from the brand's Scope of Work; the workflow appears once one is picked */}
                <label className="field">
                  <span>Task type{typeOptions.length ? ' *' : ''}</span>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value)}
                    className={errors.taskType ? 'input--error' : ''}
                    disabled={!typeOptions.length}
                  >
                    <option value="">
                      {typeOptions.length ? 'Select task type' : scope ? 'No scope of work added for this brand' : 'Loading…'}
                    </option>
                    {typeOptions.map((value) => (
                      <option key={value} value={value}>{typeLabel(value)}</option>
                    ))}
                  </select>
                  {teamMembers.length > 0 && departmentsOf(taskType).some((d) => !managersOf(d).length) && (
                    <em className="field__hint">
                      No manager for {departmentsOf(taskType).filter((d) => !managersOf(d).length).join(', ')}. Assign members yourself.
                    </em>
                  )}
                  {(errors.taskType || scopeError) && <em className="field__error">{errors.taskType || scopeError}</em>}
                </label>

                {/* Finish date (stored as dueDate), automatic priority and TAT */}
                <div className="finish">
                  <label className="field">
                    <span>Finish date *</span>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className={errors.dueDate ? 'input--error' : ''}
                    />
                    {errors.dueDate && <em className="field__error">{errors.dueDate}</em>}
                  </label>
                  <div className="field">
                    <span>Priority (automatic)</span>
                    {headerPriority ? (
                      <span className="auto-priority__badge" style={{ '--p': headerPriority.color }}>
                        <i /> {headerPriority.label}
                      </span>
                    ) : (
                      <em className="field__hint">{dueDate ? 'Task is finished' : 'Pick a finish date'}</em>
                    )}
                  </div>
                  <div className="field">
                    <span>TAT</span>
                    <em className="field__hint">{tat ? `${tat} ${tat === 1 ? 'day' : 'days'}` : 'Not set'}</em>
                  </div>
                </div>
                {tooShort && (
                  <p className="tat-warning" role="alert">
                    This task usually takes {tat} {tat === 1 ? 'day' : 'days'}. The finish date gives less time.{' '}
                    <button type="button" className="link-btn" onClick={() => setDueDate(suggestedDate())}>
                      Use {suggestedDate()}
                    </button>
                  </p>
                )}

                </fieldset>

                {taskType && (
                  <div className="field">
                    <span>Workflow</span>
                    {steps.length ? (
                      <ol className="workflow">
                        {steps.map((d, i) => {
                          const current = !d.verified && steps.slice(0, i).every((x) => x.verified)
                          return (
                            <li key={d.name} className={current ? 'workflow__step workflow__step--now' : 'workflow__step'}
                              title={d.verified ? `Verified by ${d.verifiedBy}` : 'Pending'}>
                              {d.verified ? '✓ ' : ''}{d.name}
                            </li>
                          )
                        })}
                        <li className={flow.length && !turn && status !== 'approved' ? 'workflow__step workflow__step--now' : 'workflow__step'}>
                          {status === 'approved' ? '✓ ' : ''}Client Servicing QC
                        </li>
                      </ol>
                    ) : (
                      <em className="field__hint">No departments set for this task type in the scope of work.</em>
                    )}
                    {step && !readOnly && (
                      <div className="step-actions">
                        {step.assignee && (
                          <p className="field__hint">
                            {step.name}: assigned to {step.assigneeName} · {step.submitted ? 'waiting for manager QC' : 'in progress'}
                          </p>
                        )}
                        {step.assignee === user?.id && !step.submitted && (
                          workDone
                            ? <button type="button" className="btn" onClick={() => stepAction('step', { action: 'submit' })}>Send to manager QC</button>
                            : <p className="field__hint">Start the task and attach every deliverable, then send it for QC.</p>
                        )}
                        {leadsNow && workDone && (!step.assignee || step.submitted) && (
                          <button type="button" className="btn" onClick={() => stepAction('verify', { department: step.name })}>QC approve</button>
                        )}
                        {leadsNow && step.submitted && (
                          <button type="button" className="btn" onClick={() => stepAction('step', { action: 'return' })}>Send back</button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {/* Members are picked when the task is created. Later, only a department manager in the
                    flow can change them, to hand the work to their own team. */}
                {taskId ? (
                  <div>
                    <p className="field__hint">Members: {members.map((m) => m.name).join(', ') || 'None'}</p>
                    {!readOnly && isManager(user) && (
                      <div className="step-actions">
                        <button type="button" className="btn" onClick={() => setTeamOpen((v) => !v)} aria-expanded={teamOpen}>
                          <UserPlus size={14} /> Assign member
                        </button>
                        {teamOpen && teamError && <em className="field__error" role="alert">{teamError}</em>}
                        {teamOpen && !teamError && myTeam.map((m) => (
                          <button key={m.id} type="button" className="btn" aria-pressed={members.some((x) => x.id === m.id)}
                            onClick={() => stepAction('step', { action: 'assign', userId: m.id })}>
                            {m.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                {/* Assigned members */}
                <div className="brief__line">
                  <button
                    type="button"
                    className={`due-toggle${panel === 'members' ? ' due-toggle--open' : ''}${errors.members ? ' due-toggle--error' : ''}`}
                    onClick={() => togglePanel('members')}
                    aria-expanded={panel === 'members'}
                  >
                    <UserPlus size={16} />
                    <span className="due-toggle__text">
                      <small>Members assigned *</small>
                      <strong>
                        {members.length ? members.map((m) => m.name).join(', ') : 'Assign members'}
                      </strong>
                    </span>
                    <ChevronDown size={16} className="due-toggle__chev" />
                  </button>
                </div>

                {errors.members && <em className="field__error">{errors.members}</em>}

                {panel === 'members' && (
                  <div className="due-section member-menu" role="group" aria-label="Members assigned">
                    {memberOptions.map((m) => {
                      const checked = members.some((x) => x.id === m.id)
                      return (
                        <label
                          key={m.id}
                          className={`member-option${checked ? ' member-option--on' : ''}${m.special ? ' member-option--special' : ''}`}
                        >
                          <input type="checkbox" checked={checked} onChange={() => toggleMember(m)}
                            disabled={!canEdit && !(leadsStep && m.manager === user.id)} />
                          <b>{m.special ? <Crown size={13} /> : initials(m.name)}</b>
                          <span>{m.name}</span>
                          {m.special && <em className="member-badge">Super Admin</em>}
                          {checked && <Check size={14} />}
                        </label>
                      )
                    })}
                  </div>
                )}

                  </>
                )}

                <fieldset disabled={!canEdit} style={{ display: 'contents' }}>
                {/* Objective */}
                <label className="field">
                  <span>Objective{isEdit ? '' : ' *'}</span>
                  <textarea
                    rows={2}
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    placeholder="What should this task achieve?"
                    className={errors.objective ? 'input--error' : ''}
                  />
                  {errors.objective && <em className="field__error">{errors.objective}</em>}
                </label>

                {/* Description */}
                <label className="field">
                  <span>Description *</span>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the task"
                    className={errors.description ? 'input--error' : ''}
                  />
                  {errors.description && <em className="field__error">{errors.description}</em>}
                </label>
                </fieldset>
                {/* 4b. Description attachments */}
                <div className="field">
                  <span>
                    <Paperclip size={12} /> Description attachment <small>(optional)</small>
                  </span>
                  <AttachBox
                    files={desc.files}
                    links={descriptionLinks}
                    setFiles={desc.setFiles}
                    setLinks={setDescriptionLinks}
                    taskId={taskId}
                    fileMeta={desc.meta}
                    onUploadFiles={desc.upload}
                    uploading={desc.status.uploading}
                    uploadError={desc.status.error}
                    onPreview={openDescriptionPreview}
                    fileLabel="Attach description files"
                    canUpload={canEdit}
                  />
                </div>
                {/* 5. Reference (attachment) */}
                <div className="field">
                  <span>
                    <Paperclip size={12} /> Reference (attachment) <small>(optional)</small>
                  </span>
                  <AttachBox
                    files={references}
                    links={referenceLinks}
                    setFiles={setReferences}
                    setLinks={setReferenceLinks}
                    taskId={taskId}
                    fileMeta={referenceMeta}
                    onUploadFiles={uploadReferenceFiles}
                    uploading={refStatus.uploading}
                    uploadError={refStatus.error}
                    onPreview={openReferencePreview}
                    fileLabel="Attach reference files"
                    canUpload={canEdit}
                  />
                </div>

                <fieldset disabled={!canEdit} style={{ display: 'contents' }}>
                {/* 6. List of deliverables */}
                <div className="field">
                  <span>List of deliverables *</span>
                  <NumberedList
                    items={deliverables}
                    setItems={setDeliverables}
                    placeholder="Deliverable"
                    minRows={1}
                    addLabel="Add deliverable"
                    onRemove={removeDeliverableData}
                  />
                  {errors.deliverables && <em className="field__error">{errors.deliverables}</em>}
                </div>
                </fieldset>

              </div>
            </div>

            {canEdit && (
            <button
              type="button"
              className={`btn-start${!isEdit && started ? ' btn-start--done' : ''}`}
              onClick={() => (isEdit ? saveChanges() : startWork())}
              disabled={saving || (!isEdit && started)}
            >
              {saving ? (
                isEdit ? 'Saving…' : 'Adding…'
              ) : isEdit ? (
                <>
                  <Check size={16} /> Save changes
                </>
              ) : started ? (
                <>
                  <Check size={16} /> Task added
                </>
              ) : (
                <>
                  <Plus size={15} /> Add task
                </>
              )}
            </button>
            )}
            {savedNote && <p className="form-note">{savedNote}</p>}
            {saveError && (
              <p className="form-error" role="alert">
                {saveError}
              </p>
            )}
          </section>

     
            {taskId && (
              <>
                {/* ---------------- Work Submission ---------------- */}
                <section className="modal-box">
                  <h3 className="modal-box__title">
                    <Upload size={16} /> Work Submission
                  </h3>
                  {status === 'new' && (
                    <p className="work-lock__note">Start the task to begin submitting work.</p>
                  )}
                  <fieldset className="work-lock" disabled={status === 'new'}>
                    <div className="deliverable-subs">
                      {deliverables.map((d, i) => {
                        const sub = getSub(i)
                        const meta = deliverableMeta[i] || {}
                        // Only the owner uploads; the owner/intern never review their own work.
                        const canUpload = meta.owner ? meta.owner === user.id : isLead || (Boolean(turn) && turn.toLowerCase() === myDept) || step?.assignee === user.id
                        const canReview = user.id !== meta.owner && user.id !== meta.intern
                        const total = sub.files.length + sub.links.length
                        const approvedAll = [
                          ...sub.files.map((n) => `f:${n}`),
                          ...sub.links.map((u) => `l:${u}`),
                        ].filter((k) => reviewSummary(sub.reviews[k]).tone === 'good').length
                        return (
                          <div key={i} className="deliverable-sub">
                            <h4 className="deliverable-sub__title">
                              <span>
                                {i + 1}. {d.trim() || `Deliverable ${i + 1}`}
                              </span>
                              {total > 0 && (
                                <small
                                  className={`deliverable-sub__count${approvedAll === total ? ' deliverable-sub__count--done' : ''
                                    }`}
                                >
                                  {approvedAll}/{total} approved
                                </small>
                              )}
                            </h4>
                            {(() => {
                              const m = deliverableMeta[i] || {}
                              if (!m.owner && !m.intern && !m.dueDate) return null
                              return (
                                <p className="dlv-meta">
                                  {m.intern && <span>Intern: <b>{nameOf(m.intern) || 'Former member'}</b></span>}
                                  {m.owner && <span>Owner: <b>{nameOf(m.owner) || 'Former member'}</b></span>}
                                  {m.dueDate && (
                                    <span className={m.dueDate < todayKey && (total === 0 || approvedAll !== total) ? 'dlv-meta__due--late' : ''}>
                                      Due: <b>{m.dueDate}</b>
                                    </span>
                                  )}
                                </p>
                              )
                            })()}
                            {!canUpload && (
                              <p className="dlv-note">
                                {meta.owner
                                  ? `Only ${nameOf(meta.owner) || 'the owner'} (owner) can upload here.`
                                  : 'Assign an owner in the Brief to let them upload.'}
                              </p>
                            )}
                            {canUpload && meta.owner && (
                              <p className="dlv-note">You are the owner: you upload, QC → Management & Client approve.</p>
                            )}
                            {!canReview && <p className="dlv-note">You can’t review your own deliverable.</p>}
                            <AttachBox
                              files={sub.files}
                              links={sub.links}
                              setFiles={setSubField(i, 'files')}
                              setLinks={setSubField(i, 'links')}
                              reviews={sub.reviews}
                              setReviews={setSubField(i, 'reviews')}
                              myRoles={myRoles}
                              canUpload={canUpload}
                              canReview={canReview}
                              taskId={taskId}
                              fileMeta={sub.fileMeta || {}}
                              onUploadFiles={(picked) => uploadFiles(i, picked)}
                              uploading={uploading.index === i && !uploading.error}
                              uploadError={uploading.index === i ? uploading.error : ''}
                              onPreview={(name) => openPreview(i, name)}
                              fileLabel="Attach files"
                            />
                          </div>
                        )
                      })}
                    </div>
                  </fieldset>
                </section>
                {/* ---------------- Comments ---------------- */}
                <section className="modal-box">
                  <h3 className="modal-box__title">
                    <MessageSquare size={16} /> Comments
                  </h3>
                  <div className="comment-list">
                    {comments.length === 0 && <p className="comment-empty">No comments yet.</p>}
                    {comments.map((c) => (
                      <div key={c.id} className="comment">
                        <div className="comment__meta">
                          <strong>{c.author}</strong> <span>{c.time}</span>
                        </div>
                        <p>{c.text}</p>
                      </div>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment…"
                  />
                  <button type="button" className="btn-dark" onClick={addComment}>
                    Post comment
                  </button>
                </section>
              </>
            )}
          </div>
        </fieldset>
      </div>
      {preview && (
        <FilePreview
          taskId={taskId}
          files={preview.files}
          startIndex={preview.index}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
