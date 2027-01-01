import mongoose from 'mongoose'

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    // Picked from the brand's Scope of Work.
    taskType: {
      service: { type: String, default: '' },
      platform: { type: String, default: '' },
    },
    // Departments that verify the task, in order: { name, verifiedBy, verifiedWork }.
    // Copied from the Scope of Work by the server.
    departments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    // QC answer for a task without departments: { verdict, work, by }.
    qc: { type: mongoose.Schema.Types.Mixed, default: null },
    objective: { type: String, default: '' },
    description: { type: String, default: '' },
    // Files and links attached to the description (the client's brief). Same shape as `references`.
    descriptionFiles: {
      files: { type: [String], default: [] },
      links: { type: [String], default: [] },
      fileMeta: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'completed', 'approved'],
      default: 'new',
    },

    // Set with the Publish / Coordinate / Finish buttons, on approved tasks only.
    stage: { type: String, enum: ['', 'published', 'coordination', 'finished'], default: '' },
    // The day chosen with the Publish button.
    publishDate: { type: Date },

    dueDate: { type: Date },
    dueTime: { type: String, default: '' },
    reminder: {
      preset: { type: String, default: 'none' },
      amount: { type: Number, default: null },
      unit: { type: String, default: '' },
    },

    // The brand this task is for.
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null, index: true },

    // assignedTo = the owner, createdBy = who added it, members = everyone else on the task.
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // The super admin has no user record, so being assigned to a task is just this flag.
    superAdmin: { type: Boolean, default: false },

    references: {
      files: { type: [String], default: [] },
      links: { type: [String], default: [] },
      // name -> { id, ext, mime, size, uploadedAt } for reference files that were really uploaded
      // (older tasks only have the names, so this can be empty).
      fileMeta: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    deliverables: { type: [String], default: [] },
    // One entry per deliverable (same index): { owner, intern, dueDate }.
    // owner = person responsible, intern = person the owner handed it to,
    // dueDate = 'YYYY-MM-DD' or ''. Ids are User ids stored as strings.
    deliverableMeta: { type: [mongoose.Schema.Types.Mixed], default: [] },
    competitors: { type: [String], default: [] },

    // One entry per deliverable (same index): { files, links, reviews, comments }.
    submissions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    comments: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

// A task that is no longer approved (its work changed) leaves Publish / Coordination / Finished.
taskSchema.pre('save', function () {
  if (this.status !== 'approved') this.stage = ''
})

export default mongoose.model('Task', taskSchema)
