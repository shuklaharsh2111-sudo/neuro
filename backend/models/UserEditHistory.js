
import mongoose from 'mongoose'

const changeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    oldValue: { type: mongoose.Schema.Types.Mixed, default: null },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null },
    sensitive: { type: Boolean, default: false },
  },
  { _id: false }
)

const userEditHistorySchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    editorName: { type: String, default: '' },
    editorRole: { type: String, default: '' },
    changes: { type: [changeSchema], default: [] },
    editedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

userEditHistorySchema.index({ employee: 1, editedAt: -1 })

export default mongoose.model('UserEditHistory', userEditHistorySchema)