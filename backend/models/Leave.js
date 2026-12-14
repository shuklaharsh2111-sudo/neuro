import mongoose from 'mongoose'

// One leave request: a person, the days it covers, and whether it was approved or rejected.
// The Attendance page counts these for "today" (total, approved, rejected).
const leaveSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // 'full' = whole day(s), 'half' = half day
    dayType: { type: String, enum: ['full', 'half'], default: 'full' },
    // Calendar days as YYYY-MM-DD, in the same timezone the attendance page uses.
    fromDate: { type: String, required: true },
    toDate: { type: String, required: true },
    reason: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
)

leaveSchema.index({ fromDate: 1, toDate: 1 })

export default mongoose.model('Leave', leaveSchema)
