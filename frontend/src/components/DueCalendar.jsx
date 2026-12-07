import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const pad = (n) => String(n).padStart(2, '0')
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`

// Always-visible month calendar. `value` and `onChange` use YYYY-MM-DD strings.
export default function DueCalendar({ value, onChange }) {
  const now = new Date()
  const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate())

  const start = value ? value.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1]
  const [view, setView] = useState({ year: start[0], month: start[1] - 1 })

  const shift = (delta) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })

  const goToday = () => {
    setView({ year: now.getFullYear(), month: now.getMonth() })
    onChange(todayIso)
  }

  const offset = (new Date(view.year, view.month, 1).getDay() + 6) % 7 // Monday first
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const selectedLabel = value
    ? (() => {
        const [y, m, d] = value.split('-').map(Number)
        return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      })()
    : 'No date selected'

  return (
    <div className="cal">
      <div className="cal__head">
        <button type="button" className="cal__nav" onClick={() => shift(-1)} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <strong>
          {MONTHS[view.month]} {view.year}
        </strong>
        <button type="button" className="cal__nav" onClick={() => shift(1)} aria-label="Next month">
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="cal__grid cal__weekdays">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="cal__grid">
        {cells.map((day, i) => {
          if (day === null) return <span key={`b${i}`} />
          const iso = toIso(view.year, view.month, day)
          const cls = [
            'cal__day',
            iso === value && 'cal__day--selected',
            iso === todayIso && 'cal__day--today',
            iso < todayIso && 'cal__day--past',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={iso}
              type="button"
              className={cls}
              onClick={() => onChange(iso)}
              aria-pressed={iso === value}
              aria-label={iso}
            >
              {day}
            </button>
          )
        })}
      </div>

      <div className="cal__foot">
        <span>{selectedLabel}</span>
        <button type="button" className="link-btn" onClick={goToday}>
          Today
        </button>
      </div>
    </div>
  )
}
