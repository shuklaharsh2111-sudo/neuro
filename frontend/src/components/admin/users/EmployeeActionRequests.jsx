import { useEffect, useState } from 'react'
import axios from 'axios'
import { Check, X, RefreshCw } from 'lucide-react'
import { api, errMsg } from './userHelpers'

export default function EmployeeActionRequests({ onReviewed }) {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/api/admin/employee-action-requests?status=pending', api)
      setRequests(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      setError(errMsg(err, 'Could not load action requests'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const review = async (request, decision) => {
    const employeeName = request.employee?.name || 'this employee'

    if (!window.confirm(
      `${decision === 'approve' ? 'Approve' : 'Reject'} ${request.action} request for ${employeeName}?`
    )) return

    try {
      const { data } = await axios.patch(
        `/api/admin/employee-action-requests/${request._id}/review`,
        { decision },
        api
      )

      setNotice(data.message)
      setError('')
      await load()
      await onReviewed?.()
    } catch (err) {
      setError(errMsg(err, 'Could not review request'))
    }
  }

  return (
    <section className="au-table-card" style={{ marginBottom: 24 }}>
      <div className="au-toolbar au-toolbar--wide">
        <h3>Employee Action Requests</h3>
        <button type="button" className="icon-btn" title="Refresh requests" onClick={load}>
          <RefreshCw size={15} />
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="success-message">{notice}</p>}

      {loading ? (
        <p className="muted">Loading requests…</p>
      ) : requests.length === 0 ? (
        <div className="au-empty">
          <p>No pending employee action requests.</p>
        </div>
      ) : (
        <div className="au-table-scroll">
          <table className="au-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>REQUEST</th>
                <th>REQUESTED BY</th>
                <th>DATE</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {requests.map(r => (
                <tr key={r._id}>
                  <td>
                    <strong>{r.employee?.name || 'Employee unavailable'}</strong>
                    <div className="au-emp-email">{r.employee?.email || ''}</div>
                  </td>
                  <td>{r.action === 'delete' ? 'Delete account' : 'Deactivate account'}</td>
                  <td>{r.requestedBy?.name || 'HR'}</td>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="au-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Approve"
                        onClick={() => review(r, 'approve')}
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        title="Reject"
                        onClick={() => review(r, 'reject')}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}