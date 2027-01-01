{/*TaskCard.jsx */}
import { CalendarDays, ListChecks, MessageSquare, Paperclip } from 'lucide-react'
import { getAutoPriority } from '../data/dashboardData'
import '../styles/taskcard.css'
const MAX_AVATARS = 3
const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
const formatDue = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0)
// Counts shown as small icons on the card.
function taskCounts(task) {
  const subs = task.submissions || []
  const attachments =
    (task.references?.files?.length || 0) +
    (task.references?.links?.length || 0) +
    (task.descriptionFiles?.files?.length || 0) +
    (task.descriptionFiles?.links?.length || 0) +
    sum(subs, (s) => (s.files?.length || 0) + (s.links?.length || 0))
  const comments =
    (task.comments?.length || 0) +
    sum(subs, (s) => sum(Object.values(s.comments || {}), (arr) => arr.length))
  const checklist = (task.deliverables || []).filter((d) => d.trim()).length
  return { attachments, comments, checklist }
}
function Avatar({ person }) {
  return person.avatar ? (
    <img className="task-card__avatar" src={person.avatar} alt={person.name} title={person.name} />
  ) : (
    <span className="task-card__avatar task-card__avatar--initials" title={person.name}>
      {initialsOf(person.name)}
    </span>
  )
}
function TaskCard({ task, brand, overdue, onOpen, onDragStart, onDragEnd, dragging }) {
  const { attachments, comments, checklist } = taskCounts(task)
  const people = task.people || []
  const extra = people.length - MAX_AVATARS
  // Priority follows the due date; finished tasks have none.
  const priority = getAutoPriority(task.dueDate, task.status)
  return (
    <li
      className={`task-card${overdue ? ' task-card--overdue' : ''}${dragging ? ' task-card--dragging' : ''}${brand ? ' task-card--brand' : ''}`}
      role="button"
      tabIndex={0}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', task.id)
        onDragStart?.(task)
      }}
      onDragEnd={() => onDragEnd?.()}
      onClick={() => onOpen?.(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen?.(task)
        }
      }}
      aria-label={`Open task ${task.title}`}
    >
      {brand && (
        <span className="task-card__logo" title={brand.name} style={{ background: brand.color || '#94a3b8' }}>
          {brand.logo ? <img src={brand.logo} alt={brand.name} draggable={false} /> : brand.initials || '—'}
        </span>
      )}
      <div className="task-card__body">
      <div className="task-card__top">
        <p className="task-card__title" title={task.title}>
          {task.title}
        </p>
        {priority && (
          <span
            className="task-card__priority"
            style={{ '--p': priority.color }}
            title={priority.overdue ? 'Overdue Tasks' : `${priority.days} day${priority.days === 1 ? '' : 's'} left`}
          >
            <i /> {priority.label}
          </span>
        )}
      </div>
      <div className="task-card__meta">
        {task.dueDate && (
          <span className="task-card__due" title={overdue ? 'Overdue' : 'Finish date'}>
            <CalendarDays size={12} />
            {formatDue(task.dueDate)}
          </span>
        )}
        {attachments > 0 && (
          <span className="task-card__icon" title={`${attachments} attachment${attachments === 1 ? '' : 's'}`}>
            <Paperclip size={12} />
            {attachments}
          </span>
        )}
        {comments > 0 && (
          <span className="task-card__icon" title={`${comments} comment${comments === 1 ? '' : 's'}`}>
            <MessageSquare size={12} />
            {comments}
          </span>
        )}
        {checklist > 0 && (
          <span className="task-card__icon" title={`${checklist} deliverable${checklist === 1 ? '' : 's'}`}>
            <ListChecks size={13} />
            {checklist}
          </span>
        )}
        {people.length > 0 && (
          <span className="task-card__people">
            {people.slice(0, MAX_AVATARS).map((p) => (
              <Avatar key={p.id} person={p} />
            ))}
            {extra > 0 && (
              <span
                className="task-card__avatar task-card__avatar--more"
                title={people
                  .slice(MAX_AVATARS)
                  .map((p) => p.name)
                  .join(', ')}
              >
                +{extra}
              </span>
            )}
          </span>
        )}
      </div>
      </div>
    </li>
  )
}
// The tasks of one status box (New, Work in Progress, ...).
export default function TaskCards({ tasks, brand, onOpen, onDragStart, onDragEnd, draggingId }) {
  if (tasks.length === 0) return <p className="task-cards__empty">No tasks</p>
  const today = new Date().toISOString().slice(0, 10)
  const isOpen = (t) => t.status !== 'completed' && t.status !== 'approved'
  return (
    <ul className="task-cards">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          brand={brand}
          overdue={isOpen(task) && Boolean(task.dueDate) && task.dueDate < today}
          onOpen={onOpen}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          dragging={draggingId === task.id}
        />
      ))}
    </ul>
  )
}
