import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'

export const errMsg = (err) => err.response?.data?.message || 'Something went wrong. Please try again.'
export const fmtDay = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
export const fmtClock = (time) =>
  new Date(`2000-01-01T${time}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

// The saved meetings, and a way to put one new or changed meeting into the list.
export function useMeetings() {
  const [meetings, setMeetings] = useState([])
  const [error, setError] = useState('')

  const reload = useCallback(() => {
    axios.get('/api/meetings', { withCredentials: true })
      .then(({ data }) => setMeetings(data.meetings))
      .catch((err) => setError(errMsg(err)))
  }, [])

  useEffect(reload, [reload])

  const put = useCallback((saved) => setMeetings((list) =>
    [...list.filter((m) => m.id !== saved.id), saved]
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))), [])

  return { meetings, error, put, reload }
}

export const todayStr = () => new Date().toLocaleDateString('en-CA')
// The user's local 'YYYY-MM-DDTHH:mm', to compare with a meeting's date and time.
export const nowStamp = () => `${todayStr()}T${new Date().toTimeString().slice(0, 5)}`

export const MEETING_TYPES = ['Weekly JSR', 'Monthly Review', 'Escalation', 'Brainstorming', 'Approvals', 'Daily Sprints']
