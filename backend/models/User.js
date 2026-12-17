import mongoose from 'mongoose'
import { MAX_CS_BRANDS, isClientServicingDept, brandKey } from '../utils/clientServicing.js'
import bcrypt from 'bcryptjs'
const documentSchema = new mongoose.Schema(
  {
    category: { type: String, default: 'other' },
    name: { type: String, default: '' },
    url: { type: String, default: '' },
    publicId: { type: String, default: '' },
    resourceType: { type: String, default: 'raw' },
    originalName: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: String, default: '' },
    uploadedByRole: { type: String, default: '' },
  },
  { _id: true }
)
const addressSchema = new mongoose.Schema(
  {
    flatRoomNo: { type: String, default: '' },
    buildingName: { type: String, default: '' },
    street: { type: String, default: '' },
    area: { type: String, default: '' },
    landmark: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    country: { type: String, default: 'India' },
  },
  { _id: false }
)
const assetSchema = new mongoose.Schema(
  {
    asset: { type: String, default: '' },
    assetType: { type: String, default: '' },
    brand: { type: String, default: '' },
    model: { type: String, default: '' },
    serialNumber: { type: String, default: '' },
    assetId: { type: String, default: '' },
    issueDate: { type: Date, default: null },
    returnDate: { type: Date, default: null },
    condition: { type: String, default: '' },
    conditionImage: { type: String, default: '' },
    assetImage: {
      name: { type: String, default: '' },
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
      resourceType: { type: String, default: '' },
    },
    simType: { type: String, default: '' },
    telecomProvider: { type: String, default: '' },
    simContactNumber: { type: String, default: '' },
    ownershipType: { type: String, enum: ['Company Owned', 'Rented'], default: 'Company Owned' },
    ctcAmount: { type: Number, default: 0 },
    basicRent: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    totalRent: { type: Number, default: 0 },
  },

  { _id: true }
)
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    avatar: { type: String, default: '' },
    employeeId: { type: String, unique: true, sparse: true, default: null },
    personal: {
      dob: { type: Date, default: null },
      gender: { type: String, enum: ['Female', 'Male', 'Other', ''], default: '' },
      bloodGroup: { type: String, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''], default: '' },
      mobile: { type: String, default: '' },
      personalEmail: { type: String, default: '' },
      currentAddress: { type: String, default: '' },
      permanentAddress: { type: String, default: '' },
      currentAddressDetails: {
        type: addressSchema,
        default: () => ({}),
      },
      permanentAddressDetails: {
        type: addressSchema,
        default: () => ({}),
      },
      emergencyContact: {
        name: { type: String, default: '' },
        relationship: { type: String, default: '' },
        mobile: { type: String, default: '' },
      },
    },
    employment: {
      type: { type: String, enum: ['Full-time', 'Internship', ''], default: '' },
      department: { type: String, default: '' },
      designation: { type: String, default: '' },
      previousDesignation: { type: String, default: '' },
      joiningDate: { type: Date, default: null },
      status: {
        type: String,
        enum: ['Probation', 'Confirmed', 'Notice Period', 'Resigned', 'Terminated', 'Absconded', ''],
        default: 'Probation',
      },
      probationPeriod: { type: Number, default: 6 },
      probationEndDate: { type: Date, default: null },
      reportingManager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      functionalManager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      workLocation: { type: String, default: 'Mumbai Office' },
    },
    responsibilities: {
      primaryRole: { type: String, default: '' },
      keyResponsibilities: { type: [String], default: [] },
      kpis: { type: [String], default: [] },
      departmentResponsibilities: { type: String, default: '' },
      skills: { type: [String], default: [] },
      softwareTools: { type: [String], default: [] },
      assignedBrands: { type: [String], default: [] },
      aiAccess: {
        aiName: { type: String, default: '' },
        purpose: { type: String, default: '' },
      },
    },
    payroll: {
      salaryType: {
        type: String,
        enum: ['Monthly Fixed Salary', 'Stipend', 'Unpaid', ''],
        default: '',
      },
      grossSalary: { type: Number, default: 0 },
      basicSalary: { type: Number, default: 0 },
      hra: { type: Number, default: 0 },
      otherAllowances: { type: Number, default: 0 },
      professionalTax: { type: Number, default: 0 },
      netSalary: { type: Number, default: 0 },
      salaryRevisionDate: { type: Date, default: null },
      nextAppraisalDate: { type: Date, default: null },
      incentiveStructure: { type: String, default: '' },
    },
    statutory: {
      pan: { type: String, default: '' },
      aadhaarReference: { type: String, default: '' },
      bankAccountHolderName: { type: String, default: '' },
      bankName: { type: String, default: '' },
      bankAccountNumber: { type: String, default: '' },
      ifsc: { type: String, default: '' },
      branchName: { type: String, default: '' },
      bankProof: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    documents: { type: [documentSchema], default: [] },
    verification: {
      status: {
        type: String,
        enum: ['Pending', 'In Progress', 'Verified', 'Rejected', 'Verify +', 'Verified -'],
        default: 'Pending',
      },

      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      verificationDate: { type: Date, default: null },
      signedHRManual: { type: Boolean, default: false },
    },
    assets: { type: [assetSchema], default: [] },
    systemAccess: {
      officialEmail: { type: String, default: '' },
      socialAccounts: { type: [String], default: [] },
    },
    hrNotes: {
      recruitmentSource: { type: String, default: '' },
      interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      dateOfOffer: { type: Date, default: null },
      offerAcceptanceDate: { type: Date, default: null },
      previousExperience: { type: Number, default: 0 },
      previousCTC: { type: Number, default: 0 },
      notes: { type: String, default: '' },
      internalRemarks: { type: String, default: '' },
    },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    role: { type: String, enum: ['user', 'hr', 'admin'], default: 'user' },
    isActive: { type: Boolean, default: true },
    accountStatus: {
      type: String,
      enum: ['active', 'deactivated', 'deleted'],
      default: 'active',
    },
    // Why the account was deactivated or deleted (from the approved request). Cleared on reactivation.
    statusReason: { type: String, default: '' },
    deactivatedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
)
// A Client Servicing user can have at most MAX_CS_BRANDS brands. Checked whenever the brands or the
// department change, so admin, HR and Super Admin edits all obey it (older records are not blocked on unrelated edits).
userSchema.pre('validate', function () {
  if (!isClientServicingDept(this.employment?.department)) return
  if (!this.isNew && !this.isModified('responsibilities.assignedBrands') && !this.isModified('employment.department')) return
  const count = new Set((this.responsibilities?.assignedBrands || []).map(brandKey).filter(Boolean)).size
  if (count > MAX_CS_BRANDS) {
    throw Object.assign(new Error(`A Client Servicing user can have at most ${MAX_CS_BRANDS} brands (${count} selected).`), { status: 400 })
  }
})
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})
userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password)
}
export default mongoose.model('User', userSchema)