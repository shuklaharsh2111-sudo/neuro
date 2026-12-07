import { useEffect, useState } from 'react'
import { X, FileText, Upload, MessageSquare } from 'lucide-react'

export default function NewTaskModal({ user, onClose }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')

  const [files, setFiles] = useState([])
  const [notes, setNotes] = useState('')

  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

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
          {/* Brief */}
          <section className="modal-box">
            <h3 className="modal-box__title">
              <FileText size={16} /> Brief
            </h3>
            <label className="field">
              <span>Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title" />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What needs to be done?"
              />
            </label>
            <label className="field">
              <span>Due date</span>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </label>
          </section>

          {/* Work Submission */}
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

          {/* Comments */}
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
