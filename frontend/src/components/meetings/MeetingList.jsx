import { useEffect, useState } from 'react'
import { Clock3, Video, FileText, Flag } from 'lucide-react'
import api from './api'
import MeetingDetailsModal from './MeetingDetailsModal'
import SendMomModal from './SendMomModal'
import ReviewMomModal from './ReviewMomModal'
import { errMsg, fmtClock, nowStamp } from './meetingUtils'
import '../../styles/meetings.css'

const MOM_LABEL = { pending: 'MoM Pending', approved: 'MoM Approved', sent_back: 'Edit MoM', rejected: 'MoM Rejected' }
const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('')

// Meeting cards, with the windows each card opens.
export default function MeetingList({ meetings, all, onChange, reviewer = false }) {
  const [open, setOpen] = useState(null) // { id, view: 'details' | 'mom' | 'review' }
  const [error, setError] = useState('')
  const [now, setNow] = useState(nowStamp)
  const meeting = open && (all || meetings).find((m) => m.id === open.id)
  const close = () => setOpen(null)

  // Join Now unlocks when the meeting's time arrives.
  useEffect(() => {
    const timer = setInterval(() => setNow(nowStamp()), 15000)
    return () => clearInterval(timer)
  }, [])

  const join = async (m) => {
    setError('')
    window.open(m.link, '_blank', 'noopener,noreferrer')
    try {
      const { data } = await api.put(`/meetings/${m.id}/join`, { now: nowStamp() })
      onChange(data.meeting)
    } catch (err) {
      setError(errMsg(err))
    }
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <ul className="mtg-list">
        {meetings.map((m) => {
          const date = new Date(`${m.date}T00:00:00`)
          const started = now >= `${m.date}T${m.time}`
          return (
            <li key={m.id} className="mtg-card">
              <div className="mtg-date"><b>{date.getDate()}</b><span>{date.toLocaleDateString('en-IN', { month: 'short' })}</span></div>
              <button type="button" className="mtg-body" onClick={() => setOpen({ id: m.id, view: 'details' })}>
                <span>
                  {m.company.name}{m.type && ` · ${m.type}`}
                  {m.priority && <em className={`prio-pill ${m.priority}`}> <Flag size={11} /> {m.priority}</em>}
                </span>
                <strong>{m.subject}</strong>
                <span><Clock3 size={12} /> {fmtClock(m.time)} · {started ? 'Started' : 'Upcoming'}</span>
                <span className="mtg-avatars">
                  {m.attendees.slice(0, 4).map((a, i) => <i key={i} title={`${a.name} — ${a.designation}`}>{initials(a.name)}</i>)}
                  {m.attendees.length > 4 && <i>+{m.attendees.length - 4}</i>}
                </span>
              </button>
              <div className="mtg-actions">
                {m.mine && (
                  <button type="button" className="mtg-join" disabled={!started} onClick={() => join(m)}><Video size={14} /> Join Now</button>
                )}
                {m.mine && m.joined && (
                  <button type="button" onClick={() => setOpen({ id: m.id, view: 'mom' })}><FileText size={14} /> {MOM_LABEL[m.mom?.status] || 'Send MoM'}</button>
                )}
                {reviewer && m.mom && (
                  <button type="button" onClick={() => setOpen({ id: m.id, view: 'review' })}><FileText size={14} /> {m.mom.status === 'pending' ? 'Review MoM' : 'View MoM'}</button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {meeting && open.view === 'details' && <MeetingDetailsModal meeting={meeting} onUpdated={onChange} onClose={close} />}
      {meeting && open.view === 'mom' && <SendMomModal meeting={meeting} onSaved={(m) => { onChange(m); close() }} onClose={close} />}
      {meeting && open.view === 'review' && <ReviewMomModal meeting={meeting} onSaved={onChange} onClose={close} />}
    </>
  )
}
