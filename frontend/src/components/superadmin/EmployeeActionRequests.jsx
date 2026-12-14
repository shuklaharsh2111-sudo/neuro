
import { useEffect, useState } from 'react'
import axios from 'axios'
import { Check, X, RefreshCw, ShieldCheck, Ban, Trash2 } from 'lucide-react'
import { api, errMsg } from '../admin/users/userHelpers'

export default function EmployeeActionRequests({ onReviewed }) {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reviewTarget, setReviewTarget] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/api/superadmin/employee-action-requests?status=pending', api)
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

  const review = async () => {
    if (!reviewTarget || busy) return

    setBusy(true)

    try {
      const { data } = await axios.patch(
        `/api/superadmin/employee-action-requests/${reviewTarget.request._id}/review`,
        { decision: reviewTarget.decision },
        api
      )

      setNotice(data.message || 'Request reviewed successfully.')
      setError('')
      setReviewTarget(null)
      await load()
      await onReviewed?.()
    } catch (err) {
      setError(errMsg(err, 'Could not review request'))
    } finally {
      setBusy(false)
    }
  }

  const employeeName = reviewTarget?.request.employee?.name || 'this employee'
  const isApprove = reviewTarget?.decision === 'approve'
  const action = reviewTarget?.request.action

  return (
    <>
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
                  <th>Workforce</th>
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
                          onClick={() => setReviewTarget({ request: r, decision: 'approve' })}
                        >
                          <Check size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          title="Reject"
                          onClick={() => setReviewTarget({ request: r, decision: 'reject' })}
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

      {reviewTarget && (
        <div
          className="admin-action-overlay"
          onClick={() => !busy && setReviewTarget(null)}
        >
          <div className="admin-action-modal" onClick={e => e.stopPropagation()}>
            <div className={`admin-action-icon ${isApprove ? 'is-deactivate' : 'is-reactivate'}`}>
              {isApprove
                ? action === 'delete'
                  ? <Trash2 size={22} />
                  : <ShieldCheck size={22} />
                : <X size={22} />}
            </div>

            <h3>{isApprove ? 'Approve Request?' : 'Reject Request?'}</h3>

            <p>
              Are you sure you want to {isApprove ? 'approve' : 'reject'} the
              <strong> {action === 'delete' ? 'delete' : 'deactivation'} request </strong>
              for <strong>{employeeName}</strong>?
              {isApprove
                ? action === 'delete'
                  ? ' Their account will be deleted.'
                  : ' Their account will be deactivated.'
                : ' The account will remain unchanged.'}
            </p>

            <div className="admin-action-footer">
              <button
                type="button"
                className="admin-action-cancel"
                onClick={() => setReviewTarget(null)}
                disabled={busy}
              >
                Cancel
              </button>

              <button
                type="button"
                className={`admin-action-confirm ${isApprove ? 'danger' : 'success'}`}
                onClick={review}
                disabled={busy}
              >
                {busy
                  ? 'Please wait…'
                  : isApprove
                    ? 'Yes, Approve'
                    : 'Yes, Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
