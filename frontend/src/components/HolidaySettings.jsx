import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { DEFAULT_RULES, WEEKDAYS, WEEK_LABELS, describeRules } from '../utils/weeklyOff'
import '../styles/holidaycalendar.css'

const api = { withCredentials: true }
const errMsg = (err, fallback) => err?.response?.data?.message || fallback
const prettyDate = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

// Holiday settings: add, edit and remove holidays.
// Only rendered for HR, admin and super admin (the server checks the role again).
// Rules from the server -> one editable row per weekday: { mode: 'work' | 'every' | 'weeks', weeks: [] }.
const toDraft = (rules) =>
  Object.fromEntries(
    WEEKDAYS.map(({ day }) => {
      const r = rules.find((x) => x.day === day)
      return [day, !r ? { mode: 'work', weeks: [] } : r.weeks.length ? { mode: 'weeks', weeks: r.weeks } : { mode: 'every', weeks: [] }]
    })
  )

const fromDraft = (draft) =>
  WEEKDAYS.flatMap(({ day }) => {
    const d = draft[day]
    if (d.mode === 'work') return []
    return [{ day, weeks: d.mode === 'weeks' ? d.weeks : [] }]
  })

export default function HolidaySettings({ holidays, weeklyOff = DEFAULT_RULES, initialDate = '', onClose, onChanged }) {
  const [tab, setTab] = useState('holidays')
  const [draft, setDraft] = useState(() => toDraft(weeklyOff))
  // The saved rule can arrive after this opens (or change after a save): restart the editor from it.
  const savedKey = JSON.stringify(weeklyOff)
  const [seenKey, setSeenKey] = useState(savedKey)
  if (seenKey !== savedKey) {
    setSeenKey(savedKey)
    setDraft(toDraft(weeklyOff))
  }
  const [date, setDate] = useState(initialDate)
  const [endDate, setEndDate] = useState('')
  const [multiDay, setMultiDay] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [year, setYear] = useState(() => (initialDate ? initialDate.slice(0, 4) : String(new Date().getFullYear())))
  const [query, setQuery] = useState('')

  const [editId, setEditId] = useState(null)
  const [editDate, setEditDate] = useState('')
  const [editName, setEditName] = useState('')
  const [confirmId, setConfirmId] = useState(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const years = useMemo(() => {
    const set = new Set(holidays.map((h) => h.date.slice(0, 4)))
    set.add(String(new Date().getFullYear()))
    set.add(year)
    return [...set].sort()
  }, [holidays, year])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return holidays.filter(
      (h) => h.date.startsWith(`${year}-`) && (!q || h.name.toLowerCase().includes(q))
    )
  }, [holidays, year, query])

  const setMode = (day, mode) =>
    setDraft((d) => ({ ...d, [day]: { mode, weeks: mode === 'weeks' && d[day].weeks.length === 0 ? [2, 4] : d[day].weeks } }))

  const toggleWeek = (day, n) =>
    setDraft((d) => {
      const has = d[day].weeks.includes(n)
      const weeks = has ? d[day].weeks.filter((w) => w !== n) : [...d[day].weeks, n].sort((a, b) => a - b)
      return { ...d, [day]: { ...d[day], weeks } }
    })

  const missingWeeks = WEEKDAYS.some(({ day }) => draft[day].mode === 'weeks' && draft[day].weeks.length === 0)
  const rulesToSave = fromDraft(draft)
  const dirty = JSON.stringify(rulesToSave) !== JSON.stringify(weeklyOff.map((r) => ({ day: r.day, weeks: r.weeks })).sort((a, b) => WEEKDAYS.findIndex((w) => w.day === a.day) - WEEKDAYS.findIndex((w) => w.day === b.day)))

  const saveWeeklyOff = async () => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await axios.put('/api/holidays/weekly-off', { rules: rulesToSave }, api)
      flash('Weekly off updated')
      await onChanged()
    } catch (err) {
      setError(errMsg(err, 'Could not save the weekly off'))
    } finally {
      setSaving(false)
    }
  }

  const flash = (msg) => {
    setNotice(msg)
    setError('')
  }

  const add = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const body = { date, name }
      if (multiDay && endDate) body.endDate = endDate
      const { data } = await axios.post('/api/holidays', body, api)
      if (typeof data.added === 'number') {
        flash(
          `${data.added} day${data.added === 1 ? '' : 's'} added` +
            (data.skipped ? ` (${data.skipped} already had a holiday)` : '')
        )
      } else {
        flash(`${name} added`)
      }
      setYear(date.slice(0, 4))
      setDate('')
      setEndDate('')
      setName('')
      await onChanged()
    } catch (err) {
      setError(errMsg(err, 'Could not add the holiday'))
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (h) => {
    setEditId(h.id)
    setEditDate(h.date)
    setEditName(h.name)
    setConfirmId(null)
    setError('')
    setNotice('')
  }

  const saveEdit = async (h) => {
    setSaving(true)
    setError('')
    try {
      await axios.put(`/api/holidays/${h.id}`, { date: editDate, name: editName }, api)
      setEditId(null)
      flash('Holiday updated')
      await onChanged()
    } catch (err) {
      setError(errMsg(err, 'Could not update the holiday'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (h) => {
    setSaving(true)
    setError('')
    try {
      await axios.delete(`/api/holidays/${h.id}`, api)
      setConfirmId(null)
      flash(`${h.name} removed`)
      await onChanged()
    } catch (err) {
      setError(errMsg(err, 'Could not remove the holiday'))
    } finally {
      setSaving(false)
    }
  }

  return createPortal(
    <div
      className="hol-backdrop hol-backdrop--top"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="hol-modal hol-modal--settings" role="dialog" aria-modal="true" aria-label="Holiday settings">
        <div className="hol-top">
          <h3>Holiday settings</h3>
          <button type="button" className="hol-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {error && <p className="hol-error" role="alert">{error}</p>}
        {notice && <p className="hol-notice" role="status">{notice}</p>}

        <div className="hol-tabs" role="tablist" aria-label="Holiday settings sections">
          <button type="button" role="tab" aria-selected={tab === 'holidays'} className={tab === 'holidays' ? 'is-active' : ''} onClick={() => setTab('holidays')}>
            Holidays
          </button>
          <button type="button" role="tab" aria-selected={tab === 'weekoff'} className={tab === 'weekoff' ? 'is-active' : ''} onClick={() => setTab('weekoff')}>
            Weekly off
          </button>
        </div>

        {tab === 'weekoff' && (
          <div className="hol-weekoff">
            <p className="hol-hint">
              Weekly-off days are left out of attendance and leave counts. Currently off: <strong>{describeRules(weeklyOff)}</strong>.
            </p>
            <ul className="hol-wk-list">
              {WEEKDAYS.map(({ day, name }) => (
                <li key={day}>
                  <span className="hol-wk-name">{name}</span>
                  <select value={draft[day].mode} onChange={(e) => setMode(day, e.target.value)} aria-label={`${name} setting`}>
                    <option value="work">Working day</option>
                    <option value="every">Off every week</option>
                    <option value="weeks">Off on selected weeks</option>
                  </select>
                  {draft[day].mode === 'weeks' && (
                    <span className="hol-wk-weeks" role="group" aria-label={`Weeks of the month ${name} is off`}>
                      {WEEK_LABELS.map((label, i) => (
                        <button
                          key={label}
                          type="button"
                          className={draft[day].weeks.includes(i + 1) ? 'is-on' : ''}
                          aria-pressed={draft[day].weeks.includes(i + 1)}
                          onClick={() => toggleWeek(day, i + 1)}
                        >
                          {label}
                        </button>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {missingWeeks && <p className="hol-error">Pick at least one week, or set that day to a working day.</p>}
            <div className="hol-wk-actions">
              <button type="button" className="hol-ghost" onClick={() => setDraft(toDraft(DEFAULT_RULES))}>
                Reset to preset
              </button>
              <button type="button" className="hol-primary" onClick={saveWeeklyOff} disabled={saving || missingWeeks || !dirty}>
                {saving ? 'Saving…' : 'Save weekly off'}
              </button>
            </div>
          </div>
        )}

        {tab === 'holidays' && (
        <>
        <form className="hol-set-form" onSubmit={add}>
          <h4 className="hol-list-title hol-list-title--first">Add new holiday</h4>
          <input
            type="text"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Holiday name (e.g. Diwali)"
            required
            aria-label="Holiday name"
          />
          <div className="hol-set-row">
            <label>
              <span>{multiDay ? 'From' : 'Date'}</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
            {multiDay && (
              <label>
                <span>To</span>
                <input type="date" value={endDate} min={date || undefined} onChange={(e) => setEndDate(e.target.value)} required />
              </label>
            )}
          </div>
          <label className="hol-check">
            <input
              type="checkbox"
              checked={multiDay}
              onChange={(e) => { setMultiDay(e.target.checked); setEndDate('') }}
            />
            <span>Runs for more than one day</span>
          </label>
          <button type="submit" className="hol-primary" disabled={saving}>
            <Plus size={15} /> {saving ? 'Saving…' : 'Add holiday'}
          </button>
        </form>

        <div className="hol-set-head">
          <h4 className="hol-list-title">Manage holidays</h4>
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        <label className="hol-search">
          <Search size={14} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search holidays"
            aria-label="Search holidays"
          />
        </label>

        {visible.length === 0 ? (
          <p className="hol-empty">{query ? 'No holidays match your search.' : `No holidays added for ${year}.`}</p>
        ) : (
          <ul className="hol-list hol-list--tall">
            {visible.map((h) =>
              editId === h.id ? (
                <li key={h.id} className="hol-edit">
                  <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} aria-label="Date" />
                  <input
                    type="text"
                    value={editName}
                    maxLength={80}
                    onChange={(e) => setEditName(e.target.value)}
                    aria-label="Holiday name"
                  />
                  <button
                    type="button"
                    className="hol-list__act hol-list__act--ok"
                    onClick={() => saveEdit(h)}
                    disabled={saving || !editDate || !editName.trim()}
                    aria-label="Save changes"
                    title="Save"
                  >
                    <Check size={15} />
                  </button>
                  <button type="button" className="hol-list__act" onClick={() => setEditId(null)} aria-label="Cancel" title="Cancel">
                    <X size={15} />
                  </button>
                </li>
              ) : (
                <li key={h.id}>
                  <span className="hol-list__date">{prettyDate(h.date)}</span>
                  <span className="hol-list__name">{h.name}</span>
                  {confirmId === h.id ? (
                    <>
                      <button type="button" className="hol-list__confirm" onClick={() => remove(h)} disabled={saving}>
                        Remove
                      </button>
                      <button type="button" className="hol-list__act" onClick={() => setConfirmId(null)} aria-label="Cancel" title="Cancel">
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="hol-list__act" onClick={() => startEdit(h)} aria-label={`Edit ${h.name}`} title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="hol-list__act hol-list__act--del"
                        onClick={() => setConfirmId(h.id)}
                        aria-label={`Remove ${h.name}`}
                        title="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </li>
              )
            )}
          </ul>
        )}
        </>
        )}
      </div>
    </div>,
    document.body
  )
}
