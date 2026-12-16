// Leave types, as stored on a leave request (keep in step with backend/models/Leave.js).
export const LEAVE_TYPE_LABEL = {
  paid_sick: 'Paid Sick Leave',
  privileged: 'Privileged Leave',
}

export const leaveTypeLabel = (type) => LEAVE_TYPE_LABEL[type] || LEAVE_TYPE_LABEL.paid_sick

export const LEAVE_STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
