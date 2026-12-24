const norm = (v) => String(v || '').trim().toLowerCase()

// A department manager is someone whose designation is "<Department> Manager".
export const isManager = (u) => {
  const department = norm(u?.employment?.department)
  return Boolean(department) && norm(u.employment.designation) === `${department} manager`
}

// Job titles per department (keep in sync with frontend/src/utils/designations.js).
const ROLES = {
  'Strategy': ['Strategist', 'Strategy Executive'],
  'Creative': ['Graphic Designer', 'Senior Graphic Designer', 'Art Director', 'Motion Graphics Designer'],
  'Social Media': ['Social Media Executive', 'Community Manager'],
  'Performance Marketing': ['PPC Executive', 'PPC Specialist', 'SEO Executive'],
  'Content & Copywriting': ['Content Writer', 'Copywriter'],
  'Video Production': ['Video Editor', 'Videographer', 'Photographer'],
  'Client Servicing': ['Client Servicing Executive', 'Account Executive'],
  'Business Development': ['Business Development Executive'],
  'Operations': ['Operations Executive', 'Project Coordinator'],
  'HR': ['HR Executive'],
  'Finance': ['Accountant', 'Finance Executive'],
  'Technology': ['Frontend Developer', 'Backend Developer', 'MERN Stack Developer'],
}

// Who may be in a manager's team: someone in the same department with one of that department's job titles.
export const canJoinTeam = (user, manager) => {
  const department = norm(manager.employment?.department)
  const titles = Object.entries(ROLES).find(([name]) => norm(name) === department)?.[1] || []
  return String(user._id) !== String(manager._id) &&
    !['admin', 'superadmin'].includes(user.role) &&
    !isManager(user) &&
    norm(user.employment?.department) === department &&
    [...titles, 'Intern'].some((title) => norm(title) === norm(user.employment?.designation))
}
