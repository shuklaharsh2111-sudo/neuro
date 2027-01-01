import { Router } from 'express'
import { isValidObjectId } from 'mongoose'
import Meeting, { MEETING_TYPES } from '../models/Meeting.js'
import { momView, buildMom, generateMeetingLink } from '../utils/momHelpers.js'
import Company from '../models/Company.js'
import { protect } from '../middleware/auth.js'
import { isBrandRestricted, assignedBrandKeys, brandKey } from '../utils/clientServicing.js'

const router = Router()
router.use(protect)

const isAdmin = (user) => ['admin', 'superadmin'].includes(user.role)
const canUseBrand = (user, brand) =>
  !isBrandRestricted(user) || assignedBrandKeys(user).includes(brandKey(brand.name))

const view = (m, user) => ({
  mine: String(m.createdBy) === String(user._id),
  joined: Boolean(m.joinedAt),
  mom: momView(m.mom),
  id: String(m._id),
  company: { id: String(m.company?._id || ''), name: m.company?.name || 'Removed brand' },
  type: m.type || '',
  subject: m.subject, date: m.date, time: m.time, priority: m.priority, link: m.link,
  attendees: m.attendees.map((a) => ({ name: a.name, designation: a.designation })),
})

// Your own meetings and those of the brands you can see.
const canSee = (user, m) =>
  isAdmin(user) || String(m.createdBy) === String(user._id) || Boolean(m.company && canUseBrand(user, m.company))

router.get('/', async (req, res) => {
  const list = await Meeting.find().sort({ date: 1, time: 1 }).populate('company', 'name')
  res.json({ meetings: list.filter((m) => canSee(req.user, m)).map((m) => view(m, req.user)) })
})

router.post('/', async (req, res) => {
  const { company, subject, date, time, priority, link } = req.body || {}
  const brand = isValidObjectId(company) ? await Company.findById(company).select('name') : null
  if (!brand || !canUseBrand(req.user, brand)) return res.status(400).json({ message: 'Choose a brand' })
  const attendees = Array.isArray(req.body.attendees) ? req.body.attendees.slice(0, 50) : []
  if (!attendees.length) return res.status(400).json({ message: 'Add at least one attendee' })
  const { type } = req.body
  if (!MEETING_TYPES.includes(type)) return res.status(400).json({ message: 'Select a meeting type' })
  const meeting = new Meeting({
    type,
    company: brand._id, subject, date, time, priority, attendees,
    link: String(link || '').trim() || generateMeetingLink(subject),
    createdBy: req.user._id,
  })
  try {
    await meeting.save()
  } catch (err) {
    if (err.name !== 'ValidationError') throw err
    return res.status(400).json({ message: 'Check the subject, date, time, attendees and meeting link (it must start with http)' })
  }
  res.status(201).json({ meeting: view({ ...meeting.toObject(), company: brand }, req.user) })
})

router.put('/:id/attendees', async (req, res) => {
  const meeting = isValidObjectId(req.params.id)
    ? await Meeting.findById(req.params.id).populate('company', 'name')
    : null
  if (!meeting || !canSee(req.user, meeting)) return res.status(404).json({ message: 'Meeting not found' })

  if (meeting.mom) return res.status(400).json({ message: 'Attendees cannot be changed after the MOM is submitted' })

  const key = (a) => `${a.name.toLowerCase()}|${a.designation.toLowerCase()}`
  const seen = new Set(meeting.attendees.map(key))
  const added = []
  for (const row of Array.isArray(req.body?.attendees) ? req.body.attendees.slice(0, 50) : []) {
    const a = { name: String(row?.name ?? '').trim().slice(0, 120), designation: String(row?.designation ?? '').trim().slice(0, 120) }
    if (!a.name || !a.designation) return res.status(400).json({ message: 'Name and designation are required' })
    if (!seen.has(key(a))) added.push(a)
    seen.add(key(a))
  }
  meeting.attendees.push(...added)
  await meeting.save()
  res.json({ meeting: view(meeting, req.user) })
})

// The signed-in user's own meeting, for joining and writing its MOM.
const ownMeeting = (req) => (isValidObjectId(req.params.id)
  ? Meeting.findOne({ _id: req.params.id, createdBy: req.user._id }).populate('company', 'name')
  : null)

// Body: { now: 'YYYY-MM-DDTHH:mm' }, the user's local time.
router.put('/:id/join', async (req, res) => {
  const meeting = await ownMeeting(req)
  if (!meeting) return res.status(404).json({ message: 'Meeting not found' })
  const now = String(req.body?.now || '')
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(now) || now < `${meeting.date}T${meeting.time}`) {
    return res.status(400).json({ message: 'This meeting has not started yet' })
  }
  meeting.joinedAt ||= new Date()
  await meeting.save()
  res.json({ meeting: view(meeting, req.user) })
})

router.put('/:id/mom', async (req, res) => {
  const meeting = await ownMeeting(req)
  if (!meeting) return res.status(404).json({ message: 'Meeting not found' })
  if (!meeting.joinedAt) return res.status(400).json({ message: 'Join the meeting before sending the MOM' })
  if (['approved', 'rejected'].includes(meeting.mom?.status)) {
    return res.status(400).json({ message: 'This MOM is final and cannot be changed' })
  }
  const { error, mom } = buildMom(req.body, meeting)
  if (error) return res.status(400).json({ message: error })
  meeting.mom = mom
  await meeting.save()
  res.json({ meeting: view(meeting, req.user) })
})

// Admin decision. Approving schedules the next meeting written in the MOM.
router.put('/:id/mom/review', async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({ message: 'Only an admin can review a MOM' })
  const status = { approve: 'approved', send_back: 'sent_back', reject: 'rejected' }[req.body?.action]
  const note = String(req.body?.note || '').trim().slice(0, 500)
  if (!status || !isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Unknown action' })
  if (status !== 'approved' && !note) return res.status(400).json({ message: 'Write a note saying why' })
  // Only a pending MOM changes, so two clicks cannot schedule two meetings.
  const meeting = await Meeting.findOneAndUpdate(
    { _id: req.params.id, 'mom.status': 'pending' },
    { $set: { 'mom.status': status, 'mom.reviewNote': note, 'mom.reviewedAt': new Date() } },
    { returnDocument: 'after' },
  ).populate('company', 'name')
  if (!meeting) return res.status(400).json({ message: 'This MOM is no longer waiting for review' })
  if (status === 'approved' && meeting.company) {
    const next = meeting.mom.nextMeeting
    await Meeting.create({
      company: meeting.company._id, type: meeting.type, subject: next.agenda.slice(0, 200), date: next.date, time: next.time,
      priority: next.priority, link: generateMeetingLink(next.agenda),
      attendees: meeting.attendees, createdBy: meeting.createdBy,
    })
  }
  res.json({ meeting: view(meeting, req.user) })
})

export default router
