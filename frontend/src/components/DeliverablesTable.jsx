import { Plus, X } from 'lucide-react'
import '../styles/deliverables.css'

export const EMPTY_META = { owner: '', intern: '', dueDate: '' }

// Same length as the deliverables list, one { owner, intern, dueDate } per row.
export const alignMeta = (meta = [], count) =>
  Array.from({ length: count }, (_, i) => ({ ...EMPTY_META, ...(meta[i] || {}) }))

// Brief > deliverables as a table:
//   Deliverable | Intern (doer) | Owner | Due date
// The doer dropdown lists every intern. Picking one fills in that intern's reporting manager as the owner
// (the owner can still be changed afterwards).
export default function DeliverablesTable({
  deliverables,
  setDeliverables,
  meta,
  setMeta,
  people,
  currentUserId,
  isLead,
  onRemove,
}) {
  const rows = alignMeta(meta, deliverables.length)

  const setName = (i, value) =>
    setDeliverables((prev) => prev.map((d, idx) => (idx === i ? value : d)))

  const setField = (i, field, value) =>
    setMeta(
      rows.map((m, idx) => {
        if (idx !== i) return m
        const next = { ...m, [field]: value }
        if (field === 'intern') {
          const manager = people.find((p) => p.id === value)?.manager
          if (manager && people.some((p) => p.id === manager)) next.owner = manager
        }
        return next
      })
    )

  const addRow = () => {
    setDeliverables((prev) => [...prev, ''])
    setMeta([...rows, { ...EMPTY_META }])
  }

  const removeRow = (i) => {
    setDeliverables((prev) => prev.filter((_, idx) => idx !== i))
    setMeta(rows.filter((_, idx) => idx !== i))
    onRemove?.(i)
  }

  const personOptions = (selectedId, only = null) => (
    <>
      <option value="">—</option>
      {(only ? people.filter((p) => only(p) || p.id === selectedId) : people).map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
      {selectedId && !people.some((p) => p.id === selectedId) && (
        <option value={selectedId}>Former member</option>
      )}
    </>
  )

  return (
    <div className="dlv">
      <div className="dlv__scroll">
        <div className="dlv__grid">
          <div className="dlv__head">
            <span>#</span>
            <span>Deliverable</span>
            <span>Intern (doer)</span>
            <span>Owner</span>
            <span>Finish date</span>
            <span />
          </div>

          {deliverables.map((name, i) => {
            const m = rows[i]
            const canAssignIntern = isLead || m.owner === currentUserId
            const internHint = canAssignIntern ? 'Choose an intern' : 'Only the owner can assign an intern'
            return (
              <div key={i} className="dlv__row">
                <span className="dlv__n">{i + 1}.</span>
                <input
                  value={name}
                  onChange={(e) => setName(i, e.target.value)}
                  placeholder={`Deliverable ${i + 1}`}
                  aria-label={`Deliverable ${i + 1}`}
                />
                <select
                  value={m.intern}
                  disabled={!canAssignIntern}
                  title={internHint}
                  onChange={(e) => setField(i, 'intern', e.target.value)}
                  aria-label={`Intern for deliverable ${i + 1}`}
                >
                  {personOptions(m.intern, (p) => p.isIntern)}
                </select>
                <select
                  value={m.owner}
                  onChange={(e) => setField(i, 'owner', e.target.value)}
                  aria-label={`Owner of deliverable ${i + 1}`}
                >
                  {personOptions(m.owner)}
                </select>
                <input
                  type="date"
                  value={m.dueDate}
                  onChange={(e) => setField(i, 'dueDate', e.target.value)}
                  aria-label={`Finish date of deliverable ${i + 1}`}
                />
                {deliverables.length > 1 ? (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => removeRow(i)}
                    aria-label={`Remove deliverable ${i + 1}`}
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <span />
                )}
              </div>
            )
          })}
        </div>
      </div>

      <button type="button" className="link-btn" onClick={addRow}>
        <Plus size={13} /> Add deliverable
      </button>
    </div>
  )
}
