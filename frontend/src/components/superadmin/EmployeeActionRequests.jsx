import { useEffect, useState } from 'react'
import axios from 'axios'
import { Check, ClipboardCheck, X, RefreshCw, ShieldCheck, Ban, Trash2 } from 'lucide-react'
import { api, errMsg, initialsOf, roleLabel } from '../admin/users/userHelpers'

const ACTION_LABEL = {
  deactivate: 'Deactivate (ban) account',
  reactivate: 'Reactivate account',
  delete: 'Delete account',
}

// Short badge text + Workforce status-pill tone (same pills the Workforce
// table uses for ONLINE / DEACTIVATED), so the request column blends in.
const ACTION_BADGE = {
  deactivate: { text: 'Deactivate', tone: 'au-status-pill--absent' },
  reactivate: { text: 'Reactivate', tone: 'au-status-pill--online' },
  delete: { text: 'Delete', tone: 'au-status-pill--absent' },
}
const TABS = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
]
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

// Employee action requests, shown inside the Super Admin Workforce page
// (between the Overview cards and the workforce table). Markup and classes
// deliberately reuse the Workforce pieces (au-overview / au-table-card /
// au-table / au-emp-cell / au-filters--pills / au-status-pill) so the section
// follows the page layout instead of looking like a separate page dropped in.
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
    const timer = setTimeout(() => load(status), 0)
    return () => clearTimeout(timer)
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
      <section className="au-overview sa-emp-actions">
        <div className="sa-emp-actions__head">
          <div>
            <h2 className="section-title">Employee Actions</h2>
            <p className="sa-emp-actions__sub">
              HR requests to deactivate, reactivate or delete an employee. Nothing changes until you approve it.
            </p>
          </div>
          <button type="button" className="icon-btn sa-emp-actions__refresh" title="Refresh requests" aria-label="Refresh requests" onClick={() => load()}>
            <RefreshCw size={15} />
          </button>
        </div>

        <div className="au-table-card sa-emp-actions__card">
          <div className="sa-emp-actions__toolbar">
            <div className="au-filters au-filters--pills sa-emp-actions__tabs">
              {TABS.map(([key, label]) => (
                <button key={key} type="button" className={status === key ? 'active' : ''} onClick={() => setStatus(key)}>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {(error || notice) && (
            <div className="sa-emp-actions__alerts">
              {error && <p className="form-error" role="alert">{error}</p>}
              {notice && <p className="success-message" role="status">{notice}</p>}
            </div>
          )}

          {loading ? (
            <p className="muted sa-emp-actions__loading">Loading requests…</p>
          ) : requests.length === 0 ? (
            <div className="au-empty">
              <ClipboardCheck size={30} />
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
                    {pendingTab ? <th aria-label="Actions" /> : <th>DECISION</th>}
                  </tr>
                </thead>
                <tbody>
                  {requests.map(r => {
                    const badge = ACTION_BADGE[r.action] || { text: r.action, tone: 'au-status-pill--left' }
                    return (
                      <tr key={r._id}>
                        <td>
                          <div className="au-emp-cell">
                            <div className="au-emp-avatar">
                              {r.employee?.avatar
                                ? <img src={r.employee.avatar} alt={r.employee.name} />
                                : <span>{initialsOf(r.employee?.name || '')}</span>}
                            </div>
                            <div className="au-emp-info">
                              <div className="au-emp-name">
                                <strong>{r.employee?.name || 'Employee unavailable'}</strong>
                              </div>
                              <span className="au-emp-email">{r.employee?.email || ''}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`au-status-pill ${badge.tone}`} title={ACTION_LABEL[r.action] || r.action}>
                            {badge.text.toUpperCase()}
                          </span>
                        </td>
                        <td className="au-td-muted sa-emp-actions__reason">{r.reason || '—'}</td>
                        <td>
                          <div className="sa-emp-actions__person">
                            <span>{r.requestedBy?.name || 'Unknown'}</span>
                            {r.requestedBy?.role && <span className="au-emp-email">{roleLabel(r.requestedBy.role)}</span>}
                          </div>
                        </td>
                        <td className="au-td-muted au-nowrap">{fmt(r.createdAt)}</td>
                        {pendingTab ? (
                          <td>
                            <div className="au-row-actions">
                              <button type="button" className="icon-btn" title="Approve" aria-label={`Approve request for ${r.employee?.name || 'employee'}`} onClick={() => openReview(r, 'approve')}>
                                <Check size={15} />
                              </button>
                              <button type="button" className="icon-btn icon-btn--danger" title="Reject" aria-label={`Reject request for ${r.employee?.name || 'employee'}`} onClick={() => openReview(r, 'reject')}>
                                <X size={15} />
                              </button>
                            </div>
                          </td>
                        ) : (
                          <td>
                            <span className={`au-status-pill ${status === 'approved' ? 'au-status-pill--online' : 'au-status-pill--absent'}`}>
                              {status.toUpperCase()}
                            </span>
                            <div className="au-emp-email sa-emp-actions__decision-meta">
                              {fmt(r.reviewedAt)}
                              {r.reviewedByLabel ? ` · ${r.reviewedByLabel}` : ''}
                            </div>
                            {r.reviewNote && <div className="au-emp-email">Note: {r.reviewNote}</div>}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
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

            <p className="sa-emp-actions__modal-line">
              <strong>Reason given:</strong> {reviewTarget.request.reason || '—'}
            </p>

            <label className="x-field sa-emp-actions__modal-line sa-emp-actions__modal-field">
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
