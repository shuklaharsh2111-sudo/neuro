import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import axios from 'axios'
import TaskBoard from '../components/TaskBoard'
import MyTasks from '../components/MyTasks'
import { decorateCompany } from '../data/dashboardData'

// Task Management for the Admin and Super Admin panels.
export default function TaskManagement({ me: meProp, view = 'board' }) {
  const context = useOutletContext()
  const me = meProp || context?.me || JSON.parse(localStorage.getItem('user') || 'null')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => Promise.all([
    axios.get('/api/tasks', { withCredentials: true }),
    axios.get('/api/companies', { withCredentials: true }),
  ])
    .then(([t, c]) => { setData({ tasks: t.data, companies: c.data }); setError('') })
    .catch(err => setError(err.response?.data?.message || 'Could not load tasks.')), [])

  useEffect(() => { load() }, [load])
  const companies = useMemo(() => (data?.companies || []).map(decorateCompany), [data])

  if (error) return <p className="form-error">{error}</p>
  if (!data || !me) return <p className="muted">Loading…</p>
  const Page = view === 'mine' ? MyTasks : TaskBoard
  return <Page user={me} companies={companies} tasks={data.tasks} onTaskSaved={load} />
}
