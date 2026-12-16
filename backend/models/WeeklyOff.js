import mongoose from 'mongoose'

// The company's weekly-off rule, one document for the whole company.
// Each rule is one weekday (0 = Sunday ... 6 = Saturday). `weeks` lists which occurrences in the
// month are off (1 = first ... 5 = fifth); an empty list means every week. A weekday with no rule is a working day.
const weeklyOffSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'company', unique: true },
    rules: [
      {
        _id: false,
        day: { type: Number, min: 0, max: 6, required: true },
        weeks: { type: [Number], default: [] },
      },
    ],
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true }
)

export default mongoose.model('WeeklyOff', weeklyOffSchema)
