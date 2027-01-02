import mongoose from 'mongoose'

const point = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 500 },
  department: { type: String, default: '', maxlength: 60 },
  count: { type: Number, default: 0, min: 0, max: 999 }, // 0 = no count
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
})

// One per brand: its Do's and Don'ts.
const playbookSchema = new mongoose.Schema({
  company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, unique: true },
  dos: [point],
  donts: [point],
}, { timestamps: true })

export default mongoose.model('Playbook', playbookSchema)
