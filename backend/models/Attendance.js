import mongoose from 'mongoose'

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'half-day', 'leave']

// One record per user per calendar day. `date` is a plain YYYY-MM-DD string
// (the admin's local calendar day) so there are no timezone surprises.
const attendanceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true },
    checkIn: { type: String, default: '', match: /^(\d{2}:\d{2})?$/ },
    checkOut: { type: String, default: '', match: /^(\d{2}:\d{2})?$/ },
    note: { type: String, default: '', maxlength: 300, trim: true },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
)

attendanceSchema.index({ user: 1, date: 1 }, { unique: true })

export default mongoose.model('Attendance', attendanceSchema)
