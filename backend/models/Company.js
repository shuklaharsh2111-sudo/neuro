
import mongoose from 'mongoose'

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    nameKey: { type: String, required: true, unique: true, select: false },
    email: { type: String, lowercase: true, trim: true, default: '' },
    industry: { type: String, default: '' },
    sector: { type: String, default: '' },
    website: { type: String, default: '' },
    accountType: { type: String, enum: ['Retainer', 'Project', 'Mixed'], default: 'Retainer' },
    accounts: { type: [mongoose.Schema.Types.Mixed], default: [] },
    statutoryBilling: { type: mongoose.Schema.Types.Mixed, default: {} },
    pocDetails: { type: mongoose.Schema.Types.Mixed, default: {} },
    ownership: { type: mongoose.Schema.Types.Mixed, default: {} },
    brandAssets: { type: mongoose.Schema.Types.Mixed, default: {} },
    logo: { type: String, default: '' },
  },
  { timestamps: true }
)

export default mongoose.model('Company', companySchema)
