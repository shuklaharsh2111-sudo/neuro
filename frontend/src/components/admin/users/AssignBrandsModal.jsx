import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Briefcase } from 'lucide-react'
import { MAX_CS_BRANDS } from '../../../utils/roles'
import { api, errMsg, getId } from './userHelpers'

const initialsOf = (name) => {
  const words = String(name).trim().split(/\s+/)
  return (words.length > 1 ? words[0][0] + words[1][0] : String(name).slice(0, 2)).toUpperCase()
}

// Lets an admin pick up to MAX_CS_BRANDS brands for a Client Servicing user.
export default function AssignBrandsModal({ user, apiBase = '/api/admin', onClose, onSaved }) {
  const [brands, setBrands] = useState([])
  const [loadingBrands, setLoadingBrands] = useState(true)
  const [picked, setPicked] = useState(() => [...(user.responsibilities?.assignedBrands || [])])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    axios
      .get('/api/admin/companies', api)
      .then((res) => active && setBrands(Array.isArray(res.data) ? res.data : []))
      .catch((err) => active && setError(errMsg(err, 'Could not load brands')))
      .finally(() => active && setLoadingBrands(false))
    return () => {
      active = false
    }
  }, [])

  // Brands that were assigned earlier but no longer exist stay visible so they can be removed.
  const names = useMemo(() => [...new Set([...brands.map((b) => b.name), ...picked])], [brands, picked])
  const logoOf = (name) => brands.find((b) => b.name === name)?.logo || ''
  const full = picked.length >= MAX_CS_BRANDS

  const toggle = (name) =>
    setPicked((list) => (list.includes(name) ? list.filter((n) => n !== name) : list.length >= MAX_CS_BRANDS ? list : [...list, name]))

  const save = async (e) => {
    e.preventDefault()
    if (picked.length > MAX_CS_BRANDS) {
      setError(`A Client Servicing user can have at most ${MAX_CS_BRANDS} brands.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      // The server replaces the whole "responsibilities" section, so send the rest of it back unchanged.
      const { data } = await axios.patch(
        `${apiBase}/users/${getId(user)}`,
        { responsibilities: { ...(user.responsibilities || {}), assignedBrands: picked } },
        api,
      )
      onSaved?.(data)
    } catch (err) {
      setError(errMsg(err, 'Could not assign brands'))
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal modal--narrow" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <div className="au-ban-head">
          <span><Briefcase size={20} /></span>
          <div>
            <h3>Assign brands</h3>
            <p>Choose up to {MAX_CS_BRANDS} brands for {user.name}. They will only see these brands.</p>
          </div>
        </div>

        <div className="form-grid">
          {error && <p className="form-error" role="alert">{error}</p>}

          <p className={`assign-count${full ? ' assign-count--full' : ''}`}>
            <b>{picked.length} / {MAX_CS_BRANDS}</b> brands assigned{full ? ' · limit reached' : ''}
          </p>

          {loadingBrands ? (
            <p className="muted">Loading brands…</p>
          ) : names.length === 0 ? (
            <p className="muted">No brands exist yet. Add brands from the Companies page first.</p>
          ) : (
            <ul className="assign-list">
              {names.map((name) => {
                const on = picked.includes(name)
                const blocked = full && !on
                const logo = logoOf(name)
                return (
                  <li key={name}>
                    <label className={`assign-item${on ? ' assign-item--on' : ''}${blocked ? ' assign-item--blocked' : ''}`}>
                      <input type="checkbox" checked={on} disabled={blocked || busy} onChange={() => toggle(name)} />
                      {logo ? <img src={logo} alt="" /> : <span className="assign-item__badge">{initialsOf(name)}</span>}
                      <span className="assign-item__name">{name}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="modal__footer">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={busy || loadingBrands}>
            {busy ? 'Saving…' : 'Save brands'}
          </button>
        </div>
      </form>
    </div>
  )
}
