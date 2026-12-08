
import mongoose from 'mongoose'

const contactSchema = new mongoose.Schema(
  {
    fullName: { type: String, default: '' },
    designation: { type: String, default: '' },
    mobile: { type: String, default: '' },
    email: { type: String, default: '' },
  },
  { _id: false }
)

const accountSchema = new mongoose.Schema(
  {
    accountType: {
      type: String,
      enum: ['Retainer', 'Project'],
      required: true,
    },
    accountName: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Onboarding', 'Active', 'Completed', 'On Hold'],
      default: 'Onboarding',
    },
    scopeOfWork: { type: mongoose.Schema.Types.Mixed, default: {} },
    agreement: {
      signingDate: { type: Date, default: null },
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      agreementNumber: { type: String, default: '' },
      document: { type: String, default: '' },
    },
    commercial: {
      retainerFee: { type: Number, default: 0 },
      projectValue: { type: Number, default: 0 },
      billingFrequency: { type: String, default: 'Monthly' },
      paymentTerms: { type: String, default: '' },
      billingTerms: { type: String, default: '' },
      milestones: { type: mongoose.Schema.Types.Mixed, default: [] },
      additionalCosts: { type: mongoose.Schema.Types.Mixed, default: {} },
      notes: { type: String, default: '' },
    },
  },
  { timestamps: true }
)

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    nameKey: { type: String, required: true, unique: true, select: false },
    email: { type: String, lowercase: true, trim: true, default: '' },
    logo: { type: String, default: '' },

    brandInformation: {
      brandName: { type: String, default: '' },
      industry: { type: String, default: '' },
      sector: { type: String, default: '' },
      website: { type: String, default: '' },
    },

    accounts: {
      type: [accountSchema],
      default: [],
    },

    statutoryBilling: {
      legalEntity: { type: String, default: '' },
      gstin: { type: String, default: '' },
      pan: { type: String, default: '' },
      billingAddress: { type: String, default: '' },
      billingState: { type: String, default: '' },
      gstCertificate: { type: String, default: '' },
      panDocument: { type: String, default: '' },
    },

    pocDetails: {
      primary: { type: contactSchema, default: () => ({}) },
      secondary: { type: contactSchema, default: () => ({}) },
    },

    ownership: {
      businessDevelopmentOwner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      accountManager: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      status: {
        type: String,
        enum: ['Onboarding', 'Active'],
        default: 'Onboarding',
      },
      internalNotes: { type: String, default: '' },
    },

    brandAssets: {
      brandGuidelines: { type: String, default: '' },
      logoFiles: { type: String, default: '' },
      assetsFolderUrl: { type: String, default: '' },
      credentialReference: { type: String, default: '' },
      communicationGroupUrl: { type: String, default: '' },
      projectWorkspaceUrl: { type: String, default: '' },
    },
  },
  { timestamps: true }
)

export default mongoose.model('Company', companySchema)
