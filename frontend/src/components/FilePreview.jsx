import { useEffect, useState } from 'react'
import axios from 'axios'
import { Download, ExternalLink, FileText, X } from 'lucide-react'
import '../styles/filepreview.css'

// Files picked for a task that is not saved yet only exist in the browser (meta.localUrl).
export const fileUrl = (taskId, meta, download = false) =>
  meta.localUrl || `/api/tasks/${taskId}/files/${meta.id}${download ? '?download=1' : ''}`

export const fmtSize = (bytes = 0) =>
  bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

// 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'other'
export function previewKind(meta) {
  const mime = String(meta?.mime || '').split(';')[0]
  if (mime.startsWith('image/')) return 'image'
  if (mime === 'application/pdf') return 'pdf'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime === 'text/plain' || mime === 'text/csv') return 'text'
  return 'other'
}

// Small embedded preview shown right under an attachment (the "output").
export function InlinePreview({ taskId, meta, name, onExpand }) {
  const kind = previewKind(meta)
  const src = fileUrl(taskId, meta)
  const [text, setText] = useState('')

  useEffect(() => {
    if (kind !== 'text') return undefined
    let cancelled = false
    axios
      .get(src, { withCredentials: true, responseType: 'text', transformResponse: (d) => d })
      .then(({ data }) => !cancelled && setText(String(data).slice(0, 3000)))
      .catch(() => !cancelled && setText('Could not load this file.'))
    return () => {
      cancelled = true
    }
  }, [kind, src])

  return (
    <div className="ip">
      {kind === 'image' && (
        <img src={src} alt={name} className="ip__image" loading="lazy" onClick={onExpand} title="Click to enlarge" />
      )}
      {kind === 'pdf' && <iframe src={src} title={name} className="ip__frame" loading="lazy" />}
      {kind === 'video' && <video src={src} controls preload="metadata" className="ip__media" />}
      {kind === 'audio' && <audio src={src} controls preload="metadata" className="ip__audio" />}
      {kind === 'text' && <pre className="ip__text">{text || 'Loading…'}</pre>}
      {kind === 'other' && (
        <div className="ip__none">
          <FileText size={22} />
          <span>No preview for this file type. Use Download to open it.</span>
        </div>
      )}
    </div>
  )
}

// Full-screen preview of one uploaded file.
// `files` is the whole list for the deliverable so ←/→ can flip between them.
export default function FilePreview({ taskId, files, startIndex = 0, onClose }) {
  const [index, setIndex] = useState(startIndex)
  const [text, setText] = useState('')
  const [textError, setTextError] = useState('')
  const file = files[index]
  const kind = previewKind(file.meta)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowRight') setIndex((i) => Math.min(files.length - 1, i + 1))
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [files.length, onClose])

  useEffect(() => {
    if (kind !== 'text') return undefined
    let cancelled = false
    axios
      .get(fileUrl(taskId, file.meta), { withCredentials: true, responseType: 'text', transformResponse: (d) => d })
      .then(({ data }) => {
        if (cancelled) return
        setText(String(data).slice(0, 200000))
        setTextError('')
      })
      .catch(() => !cancelled && setTextError('Could not load this file.'))
    return () => {
      cancelled = true
      setText('')
    }
  }, [kind, taskId, file.meta])

  const src = fileUrl(taskId, file.meta)

  return (
    <div className="fp-overlay" onClick={(e) => { e.stopPropagation(); onClose() }}>
      <div className="fp" role="dialog" aria-modal="true" aria-label={`Preview ${file.name}`} onClick={(e) => e.stopPropagation()}>
        <header className="fp__head">
          <div className="fp__title">
            <FileText size={16} />
            <strong title={file.name}>{file.name}</strong>
            <small>
              {fmtSize(file.meta.size)}
              {files.length > 1 ? ` · ${index + 1} of ${files.length}` : ''}
            </small>
          </div>
          <div className="fp__actions">
            <a className="fp__btn" href={src} target="_blank" rel="noreferrer" title="Open in a new tab">
              <ExternalLink size={15} /> Open
            </a>
            <a
              className="fp__btn"
              href={fileUrl(taskId, file.meta, true)}
              download={file.meta.localUrl ? file.name : undefined}
              title="Download"
            >
              <Download size={15} /> Download
            </a>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close preview">
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="fp__body">
          {kind === 'image' && <img key={src} src={src} alt={file.name} className="fp__image" />}
          {kind === 'pdf' && <iframe key={src} src={src} title={file.name} className="fp__frame" />}
          {kind === 'video' && <video key={src} src={src} controls className="fp__media" />}
          {kind === 'audio' && <audio key={src} src={src} controls className="fp__audio" />}
          {kind === 'text' && (
            <pre className="fp__text">{textError || text || 'Loading…'}</pre>
          )}
          {kind === 'other' && (
            <div className="fp__none">
              <FileText size={40} />
              <p>No preview is available for this file type.</p>
              <a
                className="fp__btn fp__btn--solid"
                href={fileUrl(taskId, file.meta, true)}
                download={file.meta.localUrl ? file.name : undefined}
              >
                <Download size={15} /> Download {file.name}
              </a>
            </div>
          )}
        </div>

        {files.length > 1 && (
          <footer className="fp__foot">
            <button type="button" className="fp__btn" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              ← Previous
            </button>
            <button
              type="button"
              className="fp__btn"
              disabled={index === files.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              Next →
            </button>
          </footer>
        )}
      </div>
    </div>
  )
}
