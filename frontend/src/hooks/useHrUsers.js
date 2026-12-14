import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { api, errMsg, getId } from '../components/admin/users/userHelpers'

// Employee records for the HR panel (GET /api/hr/users).
// Pass `enabled = false` until the session has been checked.
export default function useHrUsers(enabled = true) {
  const navigate = useNavigate()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const clearNotes = useCallback(() => {
    setError('')
    setNotice('')
  }, [])

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/hr/users', api)
      setUsers(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      const status = err.response?.status

      if (status === 401) {
        navigate('/login', { replace: true, state: { from: '/hr' } })
      } else if (status === 403) {
        navigate('/', { replace: true })
      } else {
        setError(errMsg(err, 'Could not load employees. Is the server running?'))
      }
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    if (!enabled) return undefined
    const timer = setTimeout(load, 0)
    return () => clearTimeout(timer)
  }, [enabled, load])

  // Called after the onboard/edit modal saves.
  const onSaved = useCallback(async (saved, wasEdit) => {
    setNotice(wasEdit ? 'Employee record updated successfully.' : 'Employee onboarded successfully.')
    await load()
  }, [load])

  // Files a request (with the reason) for the Super Admin to approve. Resolves to '' on success,
  // or an error message for the dialog to show.
  const requestAccountAction = useCallback(async (user, action, reason) => {
    clearNotes()

    try {
      const id = typeof user === 'string' ? user : getId(user)

      const { data } = await axios.post(
        `/api/hr/users/${id}/action-request`,
        { action, reason },
        api
      )

      setNotice(data.message || 'Request sent to Super Admin for approval.')
      await load()
      return ''
    } catch (err) {
      return errMsg(err, 'Could not send action request')
    }
  }, [clearNotes, load])

  return { users, loading, error, notice, setError, clearNotes, onSaved, requestAccountAction }
}
