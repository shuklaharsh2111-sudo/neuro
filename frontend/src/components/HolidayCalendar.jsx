import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import { CalendarDays, ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react'
import '../styles/holidaycalendar.css'

const api = { withCredentials: true }
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const pad = (n) => String(n).padStart(2, '0')
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const prettyDate = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })
const errMsg = (err, fallback) => err?.response?.data?.message || fallback

// Calendar icon button + a pop-up calendar that shows every holiday.
// canManage = admin / HR / super admin: they can also add and remove holidays.
export default function HolidayCalendar({ canManage = false, className = '', buttonClass = 'icon-btn' }) {
  const now = new Date()
  const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate())

  const [open, setOpen] = useState(false)
  const [holidays, setHolidays] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() })
  const [date, setDate] = useState('')
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/api/holidays', api)
      setHolidays(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      setError(errMsg(err, 'Could not load holidays'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) load()
  }, [open, load])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const byDate = useMemo(() => new Map(holidays.map((h) => [h.date, h])), [holidays])
  const yearList = useMemo(() => holidays.filter((h) => h.date.startsWith(`${view.year}-`)), [holidays, view.year])

  const shift = (delta) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })

  const offset = (new Date(view.year, view.month, 1).getDay() + 6) % 7 // Monday first
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

  const add = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await axios.post('/api/holidays', { date, name }, api)
      setDate('')
      setName('')
      await load()
    } catch (err) {
      setError(errMsg(err, 'Could not add the holiday'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (h) => {
    try {
      await axios.delete(`/api/holidays/${h.id}`, api)
      await load()
    } catch (err) {
      setError(errMsg(err, 'Could not remove the holiday'))
    }
  }

  return (
    <>
      <button
        type="button"
        className={`${buttonClass} ${className}`.trim()}
        onClick={() => setOpen(true)}
        aria-label="Open holiday calendar"
        title="Holiday calendar"
      >
        <CalendarDays size={16} />
      </button>

      {open && createPortal(
        <div className="hol-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
          <div className="hol-modal" role="dialog" aria-modal="true" aria-label="Holiday calendar">
            <div className="hol-top">
              <h3>Holiday calendar</h3>
              <button type="button" className="hol-close" onClick={() => setOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            {error && <p className="hol-error" role="alert">{error}</p>}

            <div className="hol-nav">
              <button type="button" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
              <strong>{MONTHS[view.month]} {view.year}</strong>
              <button type="button" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></button>
              <button
                type="button"
                className="hol-today"
                onClick={() => setView({ year: now.getFullYear(), month: now.getMonth() })}
              >
                Today
              </button>
            </div>

            <div className="hol-grid">
              {WEEKDAYS.map((w) => <span key={w} className="hol-dow">{w}</span>)}
              {cells.map((day, i) => {
                if (!day) return <span key={`e${i}`} />
                const iso = toIso(view.year, view.month, day)
                const holiday = byDate.get(iso)
                const sunday = (offset + day - 1) % 7 === 6
                const cls = [
                  'hol-day',
                  holiday ? 'hol-day--holiday' : '',
                  sunday && !holiday ? 'hol-day--off' : '',
                  iso === todayIso ? 'hol-day--today' : '',
                ].filter(Boolean).join(' ')
                return (
                  <button
                    key={iso}
                    type="button"
                    className={cls}
                    title={holiday ? holiday.name : sunday ? 'Weekly off' : undefined}
                    onClick={() => canManage && !holiday && setDate(iso)}
                    tabIndex={canManage ? 0 : -1}
                  >
                    <span>{day}</span>
                    {holiday && <em>{holiday.name}</em>}
                  </button>
                )
              })}
            </div>

            <div className="hol-legend">
              <span><i className="hol-dot hol-dot--holiday" /> Holiday</span>
              <span><i className="hol-dot hol-dot--off" /> Sunday (weekly off)</span>
            </div>

            {canManage && (
              <form className="hol-add" onSubmit={add}>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required aria-label="Holiday date" />
                <input
                  type="text"
                  value={name}
                  maxLength={80}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Holiday name"
                  required
                  aria-label="Holiday name"
                />
                <button type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add holiday'}</button>
              </form>
            )}

            <h4 className="hol-list-title">All holidays in {view.year}</h4>
            {loading && holidays.length === 0 ? (
              <p className="hol-empty">Loading…</p>
            ) : yearList.length === 0 ? (
              <p className="hol-empty">No holidays added for {view.year}.</p>
            ) : (
              <ul className="hol-list">
                {yearList.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      className="hol-list__row"
                      onClick={() => setView({ year: Number(h.date.slice(0, 4)), month: Number(h.date.slice(5, 7)) - 1 })}
                    >
                      <span className="hol-list__date">{prettyDate(h.date)}</span>
                      <span className="hol-list__name">{h.name}</span>
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        className="hol-list__del"
                        onClick={() => remove(h)}
                        aria-label={`Remove ${h.name}`}
                        title="Remove holiday"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
