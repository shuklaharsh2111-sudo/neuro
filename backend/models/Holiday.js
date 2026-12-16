import mongoose from 'mongoose'

// A company holiday. `date` is a calendar day (YYYY-MM-DD), one holiday per day.
const holidaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    addedBy: { type: String, default: '' },
  },
  { timestamps: true }
)

export default mongoose.model('Holiday', holidaySchema)
