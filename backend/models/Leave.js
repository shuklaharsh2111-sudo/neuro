import mongoose from 'mongoose'

const leaveSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leaveType: { type: String, enum: ['paid_sick', 'privileged'], default: 'paid_sick' },
    dayType: { type: String, enum: ['full', 'half'], default: 'full' },
    fromDate: { type: String, required: true },
    toDate: { type: String, required: true },
    reason: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewedByName: { type: String, default: '' }, // shown when the reviewer has no user document (e.g. Super Admin)
    // Every approve / reject decision in order, so the sequence can be viewed later.
    history: [
      {
        _id: false,
        status: { type: String, enum: ['pending', 'approved', 'rejected'], required: true },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        byName: { type: String, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
)

leaveSchema.index({ fromDate: 1, toDate: 1 })

export default mongoose.model('Leave', leaveSchema)