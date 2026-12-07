import { useEffect, useState } from 'react'
import {
  X,
  FileText,
  Upload,
  MessageSquare,
  Plus,
  Trash2,
  Paperclip,
  UserPlus,
  Play,
  Check,
  Bell,
  ListChecks,
} from 'lucide-react'
import { teamMembers } from '../data/dashboardData'

const PRIORITIES = [
  { value: 'low', label: 'Low', color: '#16a34a' },
  { value: 'medium', label: 'Medium', color: '#d97706' },
  { value: 'high', label: 'High', color: '#ea580c' },
  { value: 'critical', label: 'Critical', color: '#dc2626' },
]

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

export default function NewTaskModal({ user, onClose }) {
  // Brief
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('medium')
  const [dueDate, setDueDate] = useState('')
  const [reminder, setReminder] = useState('none')
  const [customAmount, setCustomAmount] = useState(3)
  const [customUnit, setCustomUnit] = useState('days')
  const [checklist, setChecklist] = useState([])
  const [checkText, setCheckText] = useState('')
  const [attachments, setAttachments] = useState([])
  const [members, setMembers] = useState([])
  const [titleError, setTitleError] = useState(false)
  const [started, setStarted] = useState(false)

  // Work submission
  const [files, setFiles] = useState([])
  const [notes, setNotes] = useState('')

  // Comments
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const addCheckItem = () => {
    const text = checkText.trim()
    if (!text) return
    setChecklist((prev) => [...prev, { id: Date.now(), text, done: false }])
    setCheckText('')
  }

  const toggleCheckItem = (id) =>
    setChecklist((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)))

  const removeCheckItem = (id) => setChecklist((prev) => prev.filter((i) => i.id !== id))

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

  const doneCount = checklist.filter((i) => i.done).length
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
                <label className="field">
                  <span>Task title</span>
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

                <label className="field">
                  <span>Description</span>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What needs to be done?"
                  />
                </label>

                <div className="field">
                  <span>Priority</span>
                  <div className="priority">
                    {PRIORITIES.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        className={`priority__btn${priority === p.value ? ' priority__btn--active' : ''}`}
                        style={{ '--p': p.color }}
                        onClick={() => setPriority(p.value)}
                        aria-pressed={priority === p.value}
                      >
                        <i /> {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span>Due date</span>
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>

                <div className="field">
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
              </div>

              <div className="brief__col">
                {/* Checklist */}
                <div className="field">
                  <span>
                    <ListChecks size={12} /> Checklist
                    {checklist.length > 0 && (
                      <b className="field__count">
                        {doneCount}/{checklist.length}
                      </b>
                    )}
                  </span>
                  <div className="inline-add">
                    <input
                      value={checkText}
                      onChange={(e) => setCheckText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addCheckItem()}
                      placeholder="Add an item"
                    />
                    <button type="button" className="btn-square" onClick={addCheckItem} aria-label="Add item">
                      <Plus size={16} />
                    </button>
                  </div>
                  {checklist.length > 0 && (
                    <ul className="checklist">
                      {checklist.map((item) => (
                        <li key={item.id} className={item.done ? 'checklist__item--done' : ''}>
                          <label>
                            <input
                              type="checkbox"
                              checked={item.done}
                              onChange={() => toggleCheckItem(item.id)}
                            />
                            <span>{item.text}</span>
                          </label>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => removeCheckItem(item.id)}
                            aria-label="Remove item"
                          >
                            <Trash2 size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Attachments */}
                <div className="field">
                  <span>
                    <Paperclip size={12} /> Attachments
                  </span>
                  <label className="upload upload--small">
                    <Paperclip size={15} />
                    <span>Attach files</span>
                    <input
                      type="file"
                      multiple
                      hidden
                      onChange={(e) => {
                        const names = Array.from(e.target.files).map((f) => f.name)
                        setAttachments((prev) => [...prev, ...names.filter((n) => !prev.includes(n))])
                        e.target.value = ''
                      }}
                    />
                  </label>
                  {attachments.length > 0 && (
                    <ul className="chip-list">
                      {attachments.map((name) => (
                        <li key={name} className="chip">
                          <span>{name}</span>
                          <button
                            type="button"
                            onClick={() => setAttachments((prev) => prev.filter((n) => n !== name))}
                            aria-label={`Remove ${name}`}
                          >
                            <X size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Members */}
                <div className="field">
                  <span>
                    <UserPlus size={12} /> Add member
                  </span>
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
            <label className="upload">
              <Upload size={18} />
              <span>Choose files to attach</span>
              <input
                type="file"
                multiple
                hidden
                onChange={(e) => setFiles(Array.from(e.target.files).map((f) => f.name))}
              />
            </label>
            {files.length > 0 && (
              <ul className="file-list">
                {files.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            )}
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
