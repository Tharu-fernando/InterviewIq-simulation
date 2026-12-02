// Mirrors JOB_ROLES in src/data/constants.js (without the icons/colours the UI needs).
export const JOB_ROLES = [
  { id: 'software-engineer', title: 'Software Engineer', skills: ['Data structures', 'Algorithms', 'System design', 'OOP', 'Testing'] },
  { id: 'frontend-developer', title: 'Frontend Developer', skills: ['React', 'JavaScript', 'CSS', 'Accessibility', 'Performance'] },
  { id: 'backend-developer', title: 'Backend Developer', skills: ['APIs', 'Databases', 'Caching', 'Security', 'Scalability'] },
  { id: 'uiux-designer', title: 'UI/UX Designer', skills: ['User research', 'Wireframing', 'Prototyping', 'Design systems', 'Usability testing'] },
  { id: 'data-analyst', title: 'Data Analyst', skills: ['SQL', 'Excel', 'Statistics', 'Visualisation', 'Python'] },
  { id: 'product-manager', title: 'Product Manager', skills: ['Prioritisation', 'Roadmaps', 'Metrics', 'Stakeholders', 'Discovery'] },
  { id: 'cybersecurity-analyst', title: 'Cybersecurity Analyst', skills: ['Networking', 'Threat modelling', 'SIEM', 'Incident response', 'OWASP'] },
  { id: 'devops-engineer', title: 'DevOps Engineer', skills: ['CI/CD', 'Docker', 'Kubernetes', 'Cloud', 'Monitoring'] },
];

export const ROLE_IDS = JOB_ROLES.map((r) => r.id);
export const getRole = (id) => JOB_ROLES.find((r) => r.id === id) || JOB_ROLES[0];
export const MODES = ['technical', 'hr', 'mixed'];
export const DIFFICULTIES = ['Intern', 'Junior', 'Mid-level', 'Senior'];

// Same list as KNOWN_SKILLS in src/pages/Profile.jsx — used for keyword CV scanning.
export const KNOWN_SKILLS = ['JavaScript', 'TypeScript', 'React', 'Angular', 'Vue', 'Node.js', 'Express', 'Python', 'Java', 'C#', 'C++',
  'SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'Firebase', 'AWS', 'Azure', 'Docker', 'Kubernetes', 'Git', 'Figma', 'Adobe XD',
  'Tableau', 'Power BI', 'Excel', 'Pandas', 'TensorFlow', 'Machine Learning', 'Flutter', 'Kotlin', 'Swift', 'Spring Boot', 'Django', 'Laravel', 'PHP'];
