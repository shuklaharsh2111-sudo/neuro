import { useEffect, useState } from 'react'
import axios from 'axios'
import { ChevronRight, Megaphone, Paperclip } from 'lucide-react'
import AnnouncementModal from './AnnouncementModal'
import '../styles/announcementfeed.css'

const api = { withCredentials: true }
const VISIBLE = 3

const when = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

// Announcements for the signed-in person. Renders nothing when there are none.
export default function AnnouncementFeed() {
  const [items, setItems] = useState([])
  const [openItem, setOpenItem] = useState(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/announcements/feed', api)
      .then(({ data }) => !cancelled && setItems(data))
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (items.length === 0) return null

  const toggle = (a) => {
    setOpenItem(a)
    if (!a.isRead) {
      setItems((list) => list.map((x) => (x.id === a.id ? { ...x, isRead: true } : x)))
      axios.post(`/api/announcements/${a.id}/read`, {}, api).catch(() => {})
    }
  }

  const unread = items.filter((a) => !a.isRead).length
  const shown = showAll ? items : items.slice(0, VISIBLE)

  return (
    <section>
      <h2 className="section-title">
        <Megaphone size={15} style={{ verticalAlign: '-2px' }} /> Announcements
        {unread > 0 && <span className="af-unread">{unread} new</span>}
      </h2>
      <div className="af-list">
        {shown.map((a) => (
          <div key={a.id} className={`af-item af-item--${a.priority}${a.isRead ? '' : ' af-item--new'}`}>
            <button type="button" className="af-head" onClick={() => toggle(a)} aria-haspopup="dialog">
              <span className="af-dot" aria-hidden="true" />
              <span className="af-title">{a.title}</span>
              {a.priority !== 'normal' && <span className={`af-tag af-tag--${a.priority}`}>{a.priority}</span>}
              <span className="af-date">{when(a.publishAt)}</span>
              {a.attachments?.length > 0 && <Paperclip size={13} className="af-chev" aria-label="Has attachments" />}
              <ChevronRight size={15} className="af-chev" />
            </button>
          </div>
        ))}
      </div>
      {items.length > VISIBLE && (
        <button type="button" className="af-more" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}
      {openItem && <AnnouncementModal announcement={openItem} onClose={() => setOpenItem(null)} />}
    </section>
  )
}
