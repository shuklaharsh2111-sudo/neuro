import { useEffect, useState } from 'react'
import axios from 'axios'
import { Users } from 'lucide-react'
import { MAX_CS_BRANDS, isClientServicingDept } from '../utils/roles'

const api = { withCredentials: true }
const key = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase()
const errMsg = (err, fallback) => err.response?.data?.message || fallback

// Choose who can see one brand. Opened from the admin Brands section.
export default function AssignPeopleModal({ brand, onClose, onSaved }) {
  const [people, setPeople] = useState(null)
  const [picked, setPicked] = useState([])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const brandsOf = (u) => u.responsibilities?.assignedBrands || []
  const idOf = (u) => String(u.id || u._id)

  useEffect(() => {
    axios.get('/api/admin/users', api)
      .then(({ data }) => {
        const list = (Array.isArray(data) ? data : data.users || []).filter((u) => u.role !== 'admin')
        setPeople(list)
        setPicked(list.filter((u) => (u.responsibilities?.assignedBrands || []).some((n) => key(n) === key(brand.name)))
          .map((u) => String(u.id || u._id)))
      })
      .catch((err) => setError(errMsg(err, 'Could not load people')))
  }, [brand.name])

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await axios.put(`/api/admin/companies/${brand.id}/members`, { userIds: picked }, api)
      onSaved()
    } catch (err) {
      setError(errMsg(err, 'Could not assign the brand'))
      setBusy(false)
    }
  }

  const q = query.trim().toLowerCase()
  const shown = (people || []).filter((u) =>
    `${u.name} ${u.employment?.department || ''} ${u.employment?.designation || ''}`.toLowerCase().includes(q))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <div className="au-ban-head">
          <span><Users size={20} /></span>
          <div>
            <h3>Assign {brand.name}</h3>
            <p>Only the people you tick (and admins) will see this brand.</p>
          </div>
        </div>
        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}
          <input type="search" placeholder="Search name or department" value={query} onChange={(e) => setQuery(e.target.value)} />
          {!people ? <p className="muted">Loading people…</p> : (
            <ul className="assign-list">
              {shown.map((u) => {
                const id = idOf(u)
                const on = picked.includes(id)
                const others = new Set(brandsOf(u).map(key).filter((n) => n !== key(brand.name))).size
                const full = !on && isClientServicingDept(u.employment?.department) && others >= MAX_CS_BRANDS
                return (
                  <li key={id}>
                    <label className={`assign-item${on ? ' assign-item--on' : ''}${full ? ' assign-item--blocked' : ''}`}>
                      <input type="checkbox" checked={on} disabled={full || busy}
                        onChange={() => setPicked((l) => (on ? l.filter((x) => x !== id) : [...l, id]))} />
                      <span className="assign-item__name">
                        {u.name}{u.employment?.department ? ` · ${u.employment.department}` : ''}{full ? ' (limit reached)' : ''}
                      </span>
                    </label>
                  </li>
                )
              })}
              {!shown.length && <li className="muted">No people found</li>}
            </ul>
          )}
        </div>
        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={busy || !people}>
            {busy ? 'Saving…' : `Save (${picked.length})`}
          </button>
        </div>
      </form>
    </div>
  )
}
