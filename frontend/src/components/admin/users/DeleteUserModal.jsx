import { useState } from 'react'
import axios from 'axios'
import { Trash2 } from 'lucide-react'
import { api, errMsg, getId } from './userHelpers'

export default function DeleteUserModal({ user, onClose, onDeleted, onError }) {
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)

    try {
      await axios.delete(`/api/admin/users/${getId(user)}`, api)
      onDeleted(user)
    } catch (err) {
      onError(errMsg(err, 'Could not delete user'))
      setBusy(false)
      onClose()
    }
  }

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <div className="modal modal--narrow" onClick={e => e.stopPropagation()}>
        <div className="au-ban-head">
          <span><Trash2 size={20} /></span>

          <div>
            <h3>Delete {user.name}?</h3>
            <p>
              Their tasks and attendance sessions will be deleted too.
              This cannot be undone.
            </p>
          </div>
        </div>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>

          <button
            type="button"
            className="btn btn--danger"
            onClick={confirm}
            disabled={busy}
          >
            {busy ? 'Deleting…' : 'Yes, delete'}
          </button>
        </div>
      </div>
    </div>
  )
}
