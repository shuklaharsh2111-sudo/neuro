import { useEffect, useState } from 'react'
import axios from 'axios'
import { Check, X, RefreshCw, ShieldCheck, Ban, Trash2 } from 'lucide-react'
import { api, errMsg, roleLabel } from '../admin/users/userHelpers'

const ACTION_LABEL = {
  deactivate: 'Deactivate (ban) account',
  reactivate: 'Reactivate account',
  delete: 'Delete account',
}
const TABS = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
]
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

export default function EmployeeActionRequests({ onReviewed }) {
  const [status, setStatus] = useState('pending')
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reviewTarget, setReviewTarget] = useState(null)
  const [reviewNote, setReviewNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async (which = status) => {
    setLoading(true)
    try {
      const { data } = await axios.get(`/api/superadmin/employee-action-requests?status=${which}`, api)
      setRequests(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      setError(errMsg(err, 'Could not load action requests'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(status)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  const openReview = (request, decision) => {
    setReviewNote('')
    setReviewTarget({ request, decision })
  }

  const review = async () => {
    if (!reviewTarget || busy) return

    setBusy(true)

    try {
      const { data } = await axios.patch(
        `/api/superadmin/employee-action-requests/${reviewTarget.request._id}/review`,
        { decision: reviewTarget.decision, reviewNote: reviewNote.trim() },
        api
      )

      setNotice(data.message || 'Request reviewed successfully.')
      setError('')
      setReviewTarget(null)
      await load()
      await onReviewed?.()
    } catch (err) {
      setError(errMsg(err, 'Could not review request'))
      setReviewTarget(null)
    } finally {
      setBusy(false)
    }
  }

  const employeeName = reviewTarget?.request.employee?.name || 'this employee'
  const isApprove = reviewTarget?.decision === 'approve'
  const action = reviewTarget?.request.action
  const pendingTab = status === 'pending'

  const consequence = {
    deactivate: ' Their account will be deactivated and they will be signed out.',
    reactivate: ' Their account will be reactivated.',
    delete: ' Their account will be deleted.',
  }[action]

  return (
    <>
      <section className="au-table-card" style={{ marginBottom: 24 }}>
        <div className="au-toolbar au-toolbar--wide">
          <div className="au-filters" style={{ margin: 0 }}>
            {TABS.map(([key, label]) => (
              <button key={key} type="button" className={status === key ? 'active' : ''} onClick={() => setStatus(key)}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="icon-btn" title="Refresh requests" onClick={() => load()}>
            <RefreshCw size={15} />
          </button>
        </div>

        {error && <p className="form-error">{error}</p>}
        {notice && <p className="success-message">{notice}</p>}

        {loading ? (
          <p className="muted">Loading requests…</p>
        ) : requests.length === 0 ? (
          <div className="au-empty">
            <p>No {status} employee action requests.</p>
          </div>
        ) : (
          <div className="au-table-scroll">
            <table className="au-table">
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>REQUEST</th>
                  <th>REASON</th>
                  <th>REQUESTED BY</th>
                  <th>DATE</th>
                  {pendingTab ? <th>ACTIONS</th> : <th>DECISION</th>}
                </tr>
              </thead>
              <tbody>
                {requests.map(r => (
                  <tr key={r._id}>
                    <td>
                      <strong>{r.employee?.name || 'Employee unavailable'}</strong>
                      <div className="au-emp-email">{r.employee?.email || ''}</div>
                    </td>
                    <td>{ACTION_LABEL[r.action] || r.action}</td>
                    <td style={{ maxWidth: 280, whiteSpace: 'normal' }}>{r.reason || '—'}</td>
                    <td>
                      {r.requestedBy?.name || 'Unknown'}
                      {r.requestedBy?.role && <div className="au-emp-email">{roleLabel(r.requestedBy.role)}</div>}
                    </td>
                    <td className="au-nowrap">{fmt(r.createdAt)}</td>
                    {pendingTab ? (
                      <td>
                        <div className="au-row-actions">
                          <button type="button" className="icon-btn" title="Approve" onClick={() => openReview(r, 'approve')}>
                            <Check size={15} />
                          </button>
                          <button type="button" className="icon-btn icon-btn--danger" title="Reject" onClick={() => openReview(r, 'reject')}>
                            <X size={15} />
                          </button>
                        </div>
                      </td>
                    ) : (
                      <td style={{ whiteSpace: 'normal' }}>
                        {fmt(r.reviewedAt)}
                        {r.reviewNote && <div className="au-emp-email">Note: {r.reviewNote}</div>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {reviewTarget && (
        <div className="admin-action-overlay" onClick={() => !busy && setReviewTarget(null)}>
          <div className="admin-action-modal" onClick={e => e.stopPropagation()}>
            <div className={`admin-action-icon ${isApprove ? 'is-deactivate' : 'is-reactivate'}`}>
              {isApprove
                ? action === 'delete'
                  ? <Trash2 size={22} />
                  : action === 'reactivate'
                    ? <ShieldCheck size={22} />
                    : <Ban size={22} />
                : <X size={22} />}
            </div>

            <h3>{isApprove ? 'Approve Request?' : 'Reject Request?'}</h3>

            <p>
              Are you sure you want to {isApprove ? 'approve' : 'reject'} the
              <strong> {(ACTION_LABEL[action] || action || '').toLowerCase()} request </strong>
              for <strong>{employeeName}</strong>?
              {isApprove ? consequence : ' The account will remain unchanged.'}
            </p>

            <p style={{ textAlign: 'left' }}>
              <strong>Reason given:</strong> {reviewTarget.request.reason || '—'}
            </p>

            <label className="x-field" style={{ textAlign: 'left', marginBottom: 12 }}>
              <span>Your note (optional)</span>
              <textarea
                rows={3}
                value={reviewNote}
                onChange={e => setReviewNote(e.target.value)}
                maxLength={500}
                placeholder="Shown to you in the history"
              />
            </label>

            <div className="admin-action-footer">
              <button type="button" className="admin-action-cancel" onClick={() => setReviewTarget(null)} disabled={busy}>
                Cancel
              </button>

              <button
                type="button"
                className={`admin-action-confirm ${isApprove ? 'danger' : 'success'}`}
                onClick={review}
                disabled={busy}
              >
                {busy ? 'Please wait…' : isApprove ? 'Yes, Approve' : 'Yes, Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
