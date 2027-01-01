import { useState } from 'react'
import { Plus } from 'lucide-react'
import AddMeetingModal from './AddMeetingModal'
import MeetingList from './MeetingList'
import MomDetails from './MomDetails'
import { useMeetings, fmtDay } from './meetingUtils'

// The Meetings section. Approved MOMs move to Records. With `reviewer`, an admin reviews MOMs.
export default function Meetings({ companies = [], reviewer = false }) {
  const { meetings, error, put, reload } = useMeetings()
  const [adding, setAdding] = useState(false)
  const [tab, setTab] = useState('meetings')
  const records = meetings.filter((m) => m.mom?.status === 'approved').reverse()
  const active = meetings.filter((m) => m.mom?.status !== 'approved')
  // Approving a MOM also schedules the next meeting, so load the list again.
  const change = (saved) => { put(saved); if (saved.mom?.status === 'approved') reload() }

  return (
    <div className="mtg-page">
      <header className="mtg-head">
        <h1>Meetings</h1>
        {!reviewer && <button type="button" className="mtg-add" onClick={() => setAdding(true)}><Plus size={16} /> Add Meeting</button>}
      </header>
      <div className="mtg-tabs">
        {[['meetings', 'Meetings', active], ['records', 'Records', records]].map(([id, title, list]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{title} ({list.length})</button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === 'meetings' && (active.length
        ? <MeetingList meetings={active} onChange={change} reviewer={reviewer} />
        : <p>No meetings scheduled.</p>)}
      {tab === 'records' && (records.length ? records.map((m) => (
        <details key={m.id} className="mtg-record">
          <summary>{m.subject} · {m.type && `${m.type} · `}{m.company.name} · {fmtDay(m.date)}</summary>
          <MomDetails mom={m.mom} />
        </details>
      )) : <p>No approved minutes yet.</p>)}
      {adding && <AddMeetingModal companies={companies} onSaved={(m) => { put(m); setAdding(false) }} onClose={() => setAdding(false)} />}
    </div>
  )
}
