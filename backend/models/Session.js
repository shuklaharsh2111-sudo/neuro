import mongoose from 'mongoose'

// One row per login. Closed by logout; `lastSeenAt` is refreshed while the
// user is active so a closed browser tab doesn't look "online" forever.
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    loginAt: { type: Date, default: Date.now },
    logoutAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

sessionSchema.index({ user: 1, loginAt: -1 })
sessionSchema.index({ loginAt: -1 })

export default mongoose.model('Session', sessionSchema)
