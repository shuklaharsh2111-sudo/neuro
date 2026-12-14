
import mongoose from 'mongoose'

const employeeActionRequestSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ['deactivate', 'reactivate', 'delete'],
      required: true,
    },
    // Why the requester wants this (e.g. why the account is being banned). Required.
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // The super admin has no User document, so reviewedBy stays empty and this records who reviewed.
    reviewedByLabel: {
      type: String,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
)

employeeActionRequestSchema.index(
  { employee: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
  }
)

export default mongoose.model('EmployeeActionRequest', employeeActionRequestSchema)