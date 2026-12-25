// Read-only details of one team task.
const STATUS = { new: 'New', in_progress: 'Work in progress', completed: 'Completed', approved: 'Approved' }

const date = (iso) => (iso
  ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  : '')

// File names are listed as text; only web links can be opened from here.
function Attachments({ files = [], links = [] }) {
  if (!files.length && !links.length) return null
  return (
    <ul>
      {files.map((name, i) => <li key={`f${i}`}>{name}</li>)}
      {links.map((url, i) => (
        <li key={`l${i}`}>
          {/^https?:\/\//i.test(url) ? <a href={url} target="_blank" rel="noreferrer">{url}</a> : url}
        </li>
      ))}
    </ul>
  )
}

export default function TeamTaskView({ task, brand, onClose }) {
  const nameOf = (id) => (task.people || []).find((p) => String(p.id) === String(id))?.name
  const deliverables = (task.deliverables || [])
    .map((name, i) => ({ name, i }))
    .filter((d) => d.name.trim())

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal tp-view" role="dialog" aria-modal="true" aria-label={task.title} onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          <h2>
            {brand?.logo && <img className="tp-view__logo" src={brand.logo} alt="" />}
            {[brand?.name, task.title].filter(Boolean).join(' · ')}
          </h2>
          <button type="button" className="btn" onClick={onClose} autoFocus>Close</button>
        </div>

        <p className="muted">
          {[STATUS[task.status], task.dueDate && `Finish ${date(task.dueDate)} ${task.dueTime || ''}`.trim()].filter(Boolean).join(' · ')}
        </p>
        <p><strong>People:</strong> {(task.people || []).map((p) => p.name).join(', ') || 'None'}</p>

        <h3>Description</h3>
        <p className="tp-view__text">{task.description || 'No description'}</p>
        <Attachments {...task.descriptionFiles} />

        <h3>Deliverables</h3>
        {!deliverables.length && <p className="muted">None added</p>}
        {deliverables.map(({ name, i }) => {
          const meta = task.deliverableMeta?.[i] || {}
          const sub = task.submissions?.[i] || {}
          const verdicts = Object.values(sub.reviews || {}).flatMap((r) => Object.entries(r))
          return (
            <div key={i} className="tp-view__item">
              <strong>{name}</strong>
              <small className="muted">
                {[nameOf(meta.owner), nameOf(meta.intern), date(meta.dueDate)].filter(Boolean).join(' · ')}
              </small>
              <Attachments files={sub.files} links={sub.links} />
              {verdicts.map(([role, verdict], n) => <small key={n}>{role}: {verdict}</small>)}
            </div>
          )
        })}

        {(task.references?.files?.length > 0 || task.references?.links?.length > 0) && <h3>References</h3>}
        <Attachments {...task.references} />

        <h3>Comments</h3>
        {!task.comments?.length && <p className="muted">No comments</p>}
        {(task.comments || []).map((c, i) => (
          <div key={i} className="tp-view__item">
            <small className="muted">{[c.author, c.time].filter(Boolean).join(' · ')}</small>
            <span className="tp-view__text">{c.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
