// Designations offered for each department. Every department has a "<Department> Manager" post.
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

export const designationsFor = (department) =>
  department ? [`${department} Manager`, ...(ROLES[department] || []), 'Intern'] : []
