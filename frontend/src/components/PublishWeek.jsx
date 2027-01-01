import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import TaskCards from './TaskCards'

// Local 'YYYY-MM-DD', to compare with the dates the server sends.
const keyOf = (d) => d.toLocaleDateString('en-CA')
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00`)
  d.setDate(d.getDate() + n)
  return keyOf(d)
}
const label = (key) => new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

// Tasks published before publish dates existed are shown on their finish date.
const publishDay = (t) => t.publishDate || (t.stage === 'published' ? t.dueDate : '')

// Seven day boxes showing the published tasks of each date.
export default function PublishWeek({ tasks, brandOf, onOpen }) {
  const today = keyOf(new Date())
  const [start, setStart] = useState(today)
  const published = tasks.filter((t) => ['published', 'finished'].includes(t.stage))
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  return (
    <section className="tb-card">
      <div className="pw-bar">
        <h2>PUBLISH</h2>
        <button type="button" onClick={() => setStart(addDays(start, -7))}><ChevronLeft size={14} /> Previous 7 days</button>
        <input type="date" aria-label="Start date" value={start} onChange={(e) => setStart(e.target.value || today)} />
        <button type="button" onClick={() => setStart(addDays(start, 7))}>Next 7 days <ChevronRight size={14} /></button>
        {start !== today && <button type="button" onClick={() => setStart(today)}>Today</button>}
      </div>
      <div className="pw-grid">
        {days.map((day) => {
          const list = published.filter((t) => publishDay(t) === day)
          return (
            <div key={day} className={`pw-day${day === today ? ' pw-day--today' : ''}`}>
              <h3>{label(day)}<b>{list.length}</b></h3>
              <div className="mt-list">
                {list.map((t) => <TaskCards key={t.id} tasks={[t]} brand={brandOf(t) || {}} onOpen={onOpen} />)}
                {!list.length && <p className="muted">No tasks</p>}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
