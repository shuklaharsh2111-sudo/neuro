import { useEffect, useState } from 'react'
import {
  X,
  FileText,
  Upload,
  MessageSquare,
  Plus,
  Paperclip,
  UserPlus,
  Play,
  Check,
  Bell,
  CalendarDays,
  ChevronDown,
  Link2,
} from 'lucide-react'
import DueCalendar from './DueCalendar'
import { teamMembers, getAutoPriority } from '../data/dashboardData'

const REMINDER_PRESETS = [
  { value: 'none', label: 'No reminder' },
  { value: 'on_due', label: 'On the due date' },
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

// Attach files and/or paste links. Used for the reference and for every deliverable.
function AttachBox({ files, links, setFiles, setLinks, fileLabel }) {
  const [linkText, setLinkText] = useState('')

  const addLink = () => {
    const raw = linkText.trim()
    if (!raw) return
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
    setLinks((prev) => (prev.includes(url) ? prev : [...prev, url]))
    setLinkText('')
  }

  return (
    <div className="attach">
      <label className="upload upload--small">
        <Paperclip size={15} />
        <span>{fileLabel}</span>
        <input
          type="file"
          multiple
          hidden
          onChange={(e) => {
            const names = Array.from(e.target.files).map((f) => f.name)
            setFiles((prev) => [...prev, ...names.filter((n) => !prev.includes(n))])
            e.target.value = ''
          }}
        />
      </label>

      <div className="attach__linkrow">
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

      {(files.length > 0 || links.length > 0) && (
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
      )}
    </div>
  )
}

export default function NewTaskModal({ user, onClose }) {
  // Brief
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [panel, setPanel] = useState(null) // 'due' | 'members' | null: one open at a time
  const [reminder, setReminder] = useState('none')
  const [customAmount, setCustomAmount] = useState(3)
  const [customUnit, setCustomUnit] = useState('days')
  const [members, setMembers] = useState([])
  const [description, setDescription] = useState('')
  const [references, setReferences] = useState([])
  const [referenceLinks, setReferenceLinks] = useState([])
  const [deliverables, setDeliverables] = useState(['', ''])
  const [competitors, setCompetitors] = useState(['', '', ''])
  const [titleError, setTitleError] = useState(false)
  const [started, setStarted] = useState(false)

  // Work submission: attachments and links per deliverable (keyed by deliverable index)
  const [submissions, setSubmissions] = useState({})
  const [notes, setNotes] = useState('')

  // Comments
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const togglePanel = (name) => setPanel((cur) => (cur === name ? null : name))

  const getSub = (i) => submissions[i] || { files: [], links: [] }
  const setSubField = (i, field) => (updater) =>
    setSubmissions((prev) => {
      const cur = prev[i] || { files: [], links: [] }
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

  const addMember = (id) => {
    const member = teamMembers.find((m) => m.id === id)
    if (member) setMembers((prev) => [...prev, member])
  }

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

  const startWork = () => {
    if (!title.trim()) {
      setTitleError(true)
      return
    }
    setTitleError(false)
    setStarted(true)
  }

  // Recalculated on every render, so it follows the due date as it changes.
  const autoPriority = getAutoPriority(dueDate)
  const dueLabel = dueDate
    ? (() => {
        const [y, m, d] = dueDate.split('-').map(Number)
        const day = new Date(y, m - 1, d).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
        return dueTime ? `${day}, ${dueTime}` : day
      })()
    : 'Set due date'
  const availableMembers = teamMembers.filter((m) => !members.some((x) => x.id === m.id))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="New task"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h2>New Task</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="modal__boxes">
          {/* ---------------- Brief ---------------- */}
          <section className="modal-box modal-box--wide">
            <h3 className="modal-box__title">
              <FileText size={16} /> Brief
            </h3>

            <div className="brief">
              <div className="brief__col">
                {/* 1. Task title */}
                <label className="field">
                  <input
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value)
                      if (e.target.value.trim()) setTitleError(false)
                    }}
                    placeholder="Task title"
                    className={titleError ? 'input--error' : ''}
                  />
                  {titleError && <em className="field__error">Please enter a task title.</em>}
                </label>

                {/* 2 + 3. Due date and assigned members: two buttons on one line, one panel open at a time */}
                <div className="brief__line">
                  <button
                    type="button"
                    className={`due-toggle${panel === 'due' ? ' due-toggle--open' : ''}`}
                    onClick={() => togglePanel('due')}
                    aria-expanded={panel === 'due'}
                  >
                    <CalendarDays size={16} />
                    <span className="due-toggle__text">
                      <small>Due date</small>
                      <strong>{dueLabel}</strong>
                    </span>
                    {autoPriority && (
                      <span className="auto-priority__badge" style={{ '--p': autoPriority.color }}>
                        <i /> {autoPriority.label}
                      </span>
                    )}
                    <ChevronDown size={16} className="due-toggle__chev" />
                  </button>

                  <button
                    type="button"
                    className={`due-toggle${panel === 'members' ? ' due-toggle--open' : ''}`}
                    onClick={() => togglePanel('members')}
                    aria-expanded={panel === 'members'}
                  >
                    <UserPlus size={16} />
                    <span className="due-toggle__text">
                      <small>Members assigned</small>
                      <strong>
                        {members.length ? members.map((m) => m.name).join(', ') : 'Assign members'}
                      </strong>
                    </span>
                    <ChevronDown size={16} className="due-toggle__chev" />
                  </button>
                </div>

                {panel === 'due' && (
                  <div className="due-section">
                    {dueDate && (
                      <div className="due-section__head">
                        <span>Pick a date</span>
                        <button type="button" className="link-btn" onClick={() => setDueDate('')}>
                          Clear
                        </button>
                      </div>
                    )}

                    <DueCalendar value={dueDate} onChange={setDueDate} />

                    {/* Priority is automatic: it follows the due date */}
                    <div className="auto-priority">
                      <span className="auto-priority__label">Priority (automatic)</span>
                      {autoPriority ? (
                        <>
                          <span className="auto-priority__badge" style={{ '--p': autoPriority.color }}>
                            <i /> {autoPriority.label}
                          </span>
                          <span className="auto-priority__note">
                            {autoPriority.overdue
                              ? `Overdue by ${Math.abs(autoPriority.days)} ${
                                  Math.abs(autoPriority.days) === 1 ? 'day' : 'days'
                                }`
                              : autoPriority.days === 0
                                ? 'Due today'
                                : `${autoPriority.days} ${autoPriority.days === 1 ? 'day' : 'days'} remaining`}
                          </span>
                        </>
                      ) : (
                        <span className="auto-priority__note">Pick a date to calculate it</span>
                      )}
                    </div>

                    <div className="due-section__row">
                      <label className="field">
                        <span>Due time</span>
                        <input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
                      </label>
                      <label className="field">
                        <span>
                          <Bell size={12} /> Reminder
                        </span>
                        <select
                          value={reminder}
                          onChange={(e) => setReminder(e.target.value)}
                          disabled={!dueDate}
                        >
                          {REMINDER_PRESETS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {!dueDate && <em className="field__hint">Pick a due date to set a reminder.</em>}
                    {dueDate && reminder === 'custom' && (
                      <div className="reminder-custom">
                        <input
                          type="number"
                          min="1"
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                        />
                        <select value={customUnit} onChange={(e) => setCustomUnit(e.target.value)}>
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                          <option value="weeks">Weeks</option>
                          <option value="months">Months</option>
                        </select>
                        <span>before due</span>
                      </div>
                    )}
                  </div>
                )}

                {panel === 'members' && (
                  <div className="due-section">
                    <select
                      value=""
                      onChange={(e) => addMember(e.target.value)}
                      disabled={availableMembers.length === 0}
                    >
                      <option value="">
                        {availableMembers.length === 0 ? 'Everyone added' : 'Select a member…'}
                      </option>
                      {availableMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    {members.length > 0 && (
                      <ul className="chip-list">
                        {members.map((m) => (
                          <li key={m.id} className="chip chip--member">
                            <b>{initials(m.name)}</b>
                            <span>{m.name}</span>
                            <button
                              type="button"
                              onClick={() => setMembers((prev) => prev.filter((x) => x.id !== m.id))}
                              aria-label={`Remove ${m.name}`}
                            >
                              <X size={12} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* 4. Description (client's exact words) */}
                <label className="field">
                  <span>Description (client&rsquo;s exact words)</span>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Paste the client’s brief exactly as they wrote it"
                  />
                </label>
                {/* 5. Reference (attachment) */}
                <div className="field">
                  <span>
                    <Paperclip size={12} /> Reference (attachment)
                  </span>
                  <AttachBox
                    files={references}
                    links={referenceLinks}
                    setFiles={setReferences}
                    setLinks={setReferenceLinks}
                    fileLabel="Attach reference files"
                  />
                </div>

                {/* 6. List of deliverables */}
                <div className="field">
                  <span>List of deliverables</span>
                  <NumberedList
                    items={deliverables}
                    setItems={setDeliverables}
                    placeholder="Deliverable"
                    minRows={1}
                    addLabel="Add deliverable"
                    onRemove={shiftSubmissions}
                  />
                </div>

                {/* 7. Competitors */}
                <div className="field">
                  <span>Competitors</span>
                  <NumberedList
                    items={competitors}
                    setItems={setCompetitors}
                    placeholder="Competitor"
                    minRows={3}
                    allowAdd={false}
                  />
                </div>

              </div>
            </div>

            <button
              type="button"
              className={`btn-start${started ? ' btn-start--done' : ''}`}
              onClick={startWork}
              disabled={started}
            >
              {started ? (
                <>
                  <Check size={16} /> Work started
                </>
              ) : (
                <>
                  <Play size={15} /> Start work
                </>
              )}
            </button>
          </section>

          {/* ---------------- Work Submission ---------------- */}
          <section className="modal-box">
            <h3 className="modal-box__title">
              <Upload size={16} /> Work Submission
            </h3>
            <div className="deliverable-subs">
              {deliverables.map((d, i) => {
                const sub = getSub(i)
                return (
                  <div key={i} className="deliverable-sub">
                    <h4 className="deliverable-sub__title">
                      {i + 1}. {d.trim() || `Deliverable ${i + 1}`}
                    </h4>
                    <AttachBox
                      files={sub.files}
                      links={sub.links}
                      setFiles={setSubField(i, 'files')}
                      setLinks={setSubField(i, 'links')}
                      fileLabel="Attach files"
                    />
                  </div>
                )
              })}
            </div>
            <label className="field">
              <span>Notes</span>
              <textarea
                rows={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add a note about your submission"
              />
            </label>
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
        </div>
      </div>
    </div>
  )
}
