import { useEffect, useState } from 'react'
import {
  CalendarClock,
  Download,
  ExternalLink,
  File,
  FileText,
  Image as ImageIcon,
  Megaphone,
  Paperclip,
  User,
  X,
} from 'lucide-react'
import '../styles/announcementmodal.css'

const isImage = (f) => (f.mimeType || '').startsWith('image/') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(f.name || f.url || '')
const isPdf = (f) => f.mimeType === 'application/pdf' || /\.pdf(\?|$)/i.test(f.name || '')

const fmtSize = (n) => {
  if (!n) return ''
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}
const fmtWhen = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
    : ''

// Cloudinary: ask for the file as a download instead of opening it.
const downloadUrl = (url) =>
  url.includes('/upload/') && !url.includes('/raw/upload/') ? url.replace('/upload/', '/upload/fl_attachment/') : url

export function AttachmentList({ files }) {
  const [preview, setPreview] = useState(null)
  if (!files?.length) return null
  const images = files.filter(isImage)
  const others = files.filter((f) => !isImage(f))

  return (
    <div className="anm-attach">
      <h4><Paperclip size={14} /> Attachments <em>{files.length}</em></h4>

      {images.length > 0 && (
        <div className="anm-gallery">
          {images.map((f) => (
            <button key={f.url} type="button" className="anm-thumb" onClick={() => setPreview(f)} title={f.name}>
              <img src={f.url} alt={f.name} loading="lazy" />
              <span>{f.name}</span>
            </button>
          ))}
        </div>
      )}

      {others.length > 0 && (
        <div className="anm-files">
          {others.map((f) => (
            <div key={f.url} className="anm-file">
              <span className={`anm-file-icon${isPdf(f) ? ' pdf' : ''}`}>
                {isPdf(f) ? <FileText size={18} /> : <File size={18} />}
              </span>
              <div className="anm-file-main">
                <strong title={f.name}>{f.name}</strong>
                <small>{isPdf(f) ? 'PDF' : 'Document'}{f.size ? ` · ${fmtSize(f.size)}` : ''}</small>
              </div>
              <a className="anm-icon-btn" href={f.url} target="_blank" rel="noreferrer" title="Open" aria-label={`Open ${f.name}`}>
                <ExternalLink size={15} />
              </a>
              <a className="anm-icon-btn" href={downloadUrl(f.url)} download={f.name} title="Download" aria-label={`Download ${f.name}`}>
                <Download size={15} />
              </a>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div className="anm-lightbox" onClick={() => setPreview(null)} role="dialog" aria-label={preview.name}>
          <button type="button" className="anm-lightbox-close" onClick={() => setPreview(null)} aria-label="Close preview">
            <X size={18} />
          </button>
          <img src={preview.url} alt={preview.name} onClick={(e) => e.stopPropagation()} />
          <a className="anm-lightbox-dl" href={downloadUrl(preview.url)} download={preview.name} onClick={(e) => e.stopPropagation()}>
            <Download size={14} /> Download
          </a>
        </div>
      )}
    </div>
  )
}

// A window that shows one announcement in full, with its attachments.
export default function AnnouncementModal({ announcement: a, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  if (!a) return null
  const priority = a.priority || 'normal'

  return (
    <div className="anm-overlay" onClick={onClose}>
      <div className={`anm-window anm-window--${priority}`} role="dialog" aria-modal="true" aria-label={a.title} onClick={(e) => e.stopPropagation()}>
        <header className="anm-head">
          <span className="anm-badge"><Megaphone size={20} /></span>
          <div className="anm-head-main">
            <div className="anm-tags">
              {priority !== 'normal' && <span className={`anm-tag anm-tag--${priority}`}>{priority}</span>}
              {a.expiresAt && <span className="anm-tag anm-tag--soft">Until {fmtWhen(a.expiresAt)}</span>}
            </div>
            <h2>{a.title}</h2>
            <div className="anm-meta">
              {a.creatorName && <span><User size={13} /> {a.creatorName}</span>}
              <span><CalendarClock size={13} /> {fmtWhen(a.publishAt)}</span>
            </div>
          </div>
          <button type="button" className="anm-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="anm-body">
          <p className="anm-text">{a.description}</p>
          <AttachmentList files={a.attachments} />
        </div>

        <footer className="anm-foot">
          <button type="button" className="anm-done" onClick={onClose}>Close</button>
        </footer>
      </div>
    </div>
  )
}

// Small helper for admin form: icon by type.
export const fileIcon = (f) => (isImage(f) ? ImageIcon : isPdf(f) ? FileText : File)
export { fmtSize }
