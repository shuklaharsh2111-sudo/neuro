import mongoose from 'mongoose'

const attendee = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  designation: { type: String, required: true, trim: true, maxlength: 120 },
}, { _id: false })

export const PRIORITIES = ['high', 'medium', 'low']
// Keep in sync with MEETING_TYPES in frontend/src/components/meetings/meetingUtils.js.
export const MEETING_TYPES = ['Weekly JSR', 'Monthly Review', 'Escalation', 'Brainstorming', 'Approvals', 'Daily Sprints']

// Minutes of Meeting: written by whoever scheduled it, then reviewed by an admin.
const momSchema = new mongoose.Schema({
  points: [String],
  attendance: [new mongoose.Schema({ name: String, designation: String, present: Boolean }, { _id: false })],
  nextSteps: [new mongoose.Schema({ text: String, date: String }, { _id: false })],
  nextMeeting: new mongoose.Schema({ date: String, time: String, agenda: String, priority: String }, { _id: false }),
  status: { type: String, enum: ['pending', 'approved', 'sent_back', 'rejected'], default: 'pending' },
  submittedAt: Date,
  reviewedAt: Date,
  reviewNote: { type: String, maxlength: 500, default: '' },
}, { _id: false })

const meetingSchema = new mongoose.Schema({
  company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
  subject: { type: String, required: true, trim: true, maxlength: 200 },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // YYYY-MM-DD
  time: { type: String, required: true, match: /^\d{2}:\d{2}$/ }, // HH:MM
  priority: { type: String, enum: ['', 'high', 'medium', 'low'], default: '' },
  link: { type: String, trim: true, maxlength: 500, match: /^(https?:\/\/\S+)?$/i, default: '' },
  attendees: [attendee],
  // '' only on meetings saved before types existed.
  type: { type: String, enum: ['', ...MEETING_TYPES], default: '' },
  mom: { type: momSchema, default: undefined },
  joinedAt: Date,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

export default mongoose.model('Meeting', meetingSchema)
