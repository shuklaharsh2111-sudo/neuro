import mongoose from 'mongoose'

// A company (brand) managed from the admin area. The logo is stored inline as a
// small data URL so no separate file storage is needed.
const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    nameKey: { type: String, required: true, unique: true, select: false },
    email: { type: String, lowercase: true, trim: true, default: '' },
    logo: { type: String, default: '' },
  },
  { timestamps: true }
)

export default mongoose.model('Company', companySchema)
