import mongoose from 'mongoose'

const readSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    readAt: { type: Date, default: Date.now },
  },
  { _id: false }
)

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 255 },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    resourceType: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
  },
  { _id: false }
)

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    priority: { type: String, enum: ['normal', 'important', 'urgent'], default: 'normal' },
    audienceType: { type: String, enum: ['everyone', 'roles', 'users'], default: 'everyone' },
    audienceRoles: [{ type: String, enum: ['user', 'hr', 'admin'] }],
    audienceUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    publishAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    creatorName: { type: String, default: '' },
    attachments: [attachmentSchema],
    readBy: [readSchema],
  },
  { timestamps: true }
)

announcementSchema.index({ status: 1, publishAt: 1, expiresAt: 1 })

export default mongoose.model('Announcement', announcementSchema)
