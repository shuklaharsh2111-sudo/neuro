import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import axios from 'axios'
import { CompanyLogo } from './CompanyLogos'
import { getBrandHealth } from '../data/dashboardData'
import '../styles/taskboard.css'

const SIDES = [['dos', "Do's", '#059669'], ['donts', "Don'ts", '#dc2626']]

const DEPARTMENTS = [
  'Strategy', 'Creative', 'Social Media', 'Performance Marketing',
  'Content & Copywriting', 'Video Production', 'Client Servicing',
  'Business Development', 'Operations', 'HR', 'Finance', 'Technology',
]
const EMPTY = { text: '', department: '', count: '' }

const departmentOptions = (
  <>
    <option value="">Department</option>
    {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
  </>
)

// One brand's Do's (left) and Don'ts (right), each with a box to add points.
function BrandPlaybook({ brand }) {
  const [book, setBook] = useState(null)
  const [drafts, setDrafts] = useState({ dos: EMPTY, donts: EMPTY })
  const [error, setError] = useState('')
  const url = `/api/companies/${brand.id}/playbook`

  const run = async (request) => {
    setError('')
    try {
      const { data } = await request()
      setBook(data)
      return true
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.')
      return false
    }
  }

  useEffect(() => {
    run(() => axios.get(url, { withCredentials: true }))
  }, [url])

  const add = async (e, list) => {
    e.preventDefault()
    const text = drafts[list].text.trim()
    if (!text) return
    const { department, count } = drafts[list]
    if (await run(() => axios.post(url, { list, text, department, count }, { withCredentials: true }))) {
      setDrafts((d) => ({ ...d, [list]: EMPTY }))
    }
  }
  const draft = (list, change) => setDrafts((d) => ({ ...d, [list]: { ...d[list], ...change } }))

  return (
    <>
      {error && <p className="move-error" role="alert">{error}</p>}
      <div className="pb">
        {SIDES.map(([list, title, color]) => (
          <section key={list} className="pb-side" style={{ '--side': color }}>
            <h4>{title} <span className="pb-total">{book?.[list].length ?? 0}</span></h4>
            <div className="pb-row pb-row--head" aria-hidden="true">
              <span>Point</span><span>Department</span><span>Count</span><span />
            </div>
            <ul className="pb-table">
              {book?.[list].map((point) => (
                <li key={point.id} className="pb-row">
                  <span>{point.text}</span>
                  <span>{point.department ? <em className="pb-tag">{point.department}</em> : '—'}</span>
                  <span>{point.count || '—'}</span>
                  <span>
                    {point.canRemove && (
                      <button type="button" aria-label={`Remove: ${point.text}`}
                        onClick={() => run(() => axios.delete(`${url}/${list}/${point.id}`, { withCredentials: true }))}>×</button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {book && !book[list].length && <p className="muted">No points yet</p>}
            <form className="pb-row" onSubmit={(e) => add(e, list)}>
              <input value={drafts[list].text} maxLength={500} placeholder="Add a point" aria-label={`Add to ${title}`}
                onChange={(e) => draft(list, { text: e.target.value })} />
              <select className="pb-dept" value={drafts[list].department} aria-label={`Department for new ${title} point`}
                onChange={(e) => draft(list, { department: e.target.value })}>
                {departmentOptions}
              </select>
              <input className="pb-count" type="number" min="0" max="999" placeholder="Count" value={drafts[list].count}
                aria-label={`Count for new ${title} point`} onChange={(e) => draft(list, { count: e.target.value })} />
              <button type="submit">Add</button>
            </form>
          </section>
        ))}
      </div>
    </>
  )
}

export default function Playbook({ companies = [], tasks = [] }) {
  const [selectedId, setSelectedId] = useState(null)
  const rowRef = useRef(null)
  const logoRefs = useRef({})
  const toastRef = useRef(null)
  const arrowRef = useRef(null)
  const selected = companies.find((c) => c.id === selectedId)

  // Place the panel under the chosen logo and point its arrow at it.
  useLayoutEffect(() => {
    if (!selectedId) return undefined
    const place = () => {
      const row = rowRef.current
      const logo = logoRefs.current[selectedId]
      const toast = toastRef.current
      if (!row || !logo || !toast) return
      const center = logo.offsetLeft + logo.offsetWidth / 2
      const left = Math.max(0, Math.min(center - toast.offsetWidth / 2, row.clientWidth - toast.offsetWidth))
      toast.style.left = `${left}px`
      arrowRef.current.style.left = `${center - left - 6}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [selectedId])

  return (
    <div className="tb">
      <header className="tb-head"><h1>Playbook</h1></header>
      <section className="tb-card">
        <h2>ACTIVE BRANDS</h2>
        {!companies.length && <p className="muted">No brands are assigned to you yet.</p>}
        <div className="company-logos" ref={rowRef}>
          {companies.map((company) => {
            const health = getBrandHealth(tasks, company.id)
            return (
              <button key={company.id} type="button" ref={(el) => { logoRefs.current[company.id] = el }}
                className={`company-logo${selectedId === company.id ? ' company-logo--active' : ''}`}
                onClick={() => setSelectedId(selectedId === company.id ? null : company.id)}
                aria-pressed={selectedId === company.id} style={{ '--health': health.color }}>
                <span className={`company-logo__ring company-logo__ring--${health.key}`}>
                  <CompanyLogo company={company} />
                </span>
                <span className="company-logo__name">{company.name}</span>
              </button>
            )
          })}
        </div>

        {selected && (
          <div className="company-toast-wrap">
            <div key={selected.id} ref={toastRef} className="company-toast" aria-label={`${selected.name} playbook`}>
              <span className="company-toast__arrow" ref={arrowRef} />
              <div className="company-toast__head"><h3>{selected.name}</h3></div>
              <BrandPlaybook brand={selected} />
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
