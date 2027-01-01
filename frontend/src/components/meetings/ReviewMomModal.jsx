import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import api from './api'
import MomDetails from './MomDetails'
import { errMsg } from './meetingUtils'
import '../../styles/meetings.css'

// The admin reads a MOM and approves it, sends it back or rejects it.
export default function ReviewMomModal({ meeting, onSaved, onClose }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const review = async (action) => {
    if (action !== 'approve' && !note.trim()) return setError('Write a note saying why')
    setBusy(true)
    setError('')
    try {
      const { data } = await api.put(`/meetings/${meeting.id}/mom/review`, { action, note })
      onSaved(data.meeting)
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return createPortal(
    <div className="modal-overlay mtg">
      <div className="modal-card wide" role="dialog" aria-modal="true" aria-label="Review MOM">
        <div className="modal-head">
          <h2>{meeting.subject} · {meeting.company.name}</h2>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <MomDetails mom={meeting.mom} />
          {meeting.mom.status === 'pending' && (
            <label className="x-field"><span>Note (needed to send back or reject)</span>
              <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          {error && <p className="error-message" role="alert">{error}</p>}
        </div>
        {meeting.mom.status === 'pending' && (
          <div className="modal-foot">
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => review('reject')}>Reject</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => review('send_back')}>Send Back</button>
            <button type="button" className="btn-primary" disabled={busy} onClick={() => review('approve')}>Approve</button>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
