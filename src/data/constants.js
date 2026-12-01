import {
  Code2, PenTool, BarChart3, Server, Smartphone, Briefcase, Shield, Cloud,
} from 'lucide-react';

export const JOB_ROLES = [
  { id: 'software-engineer', title: 'Software Engineer', icon: Code2, color: '#8b5cf6',
    skills: ['Data structures', 'Algorithms', 'System design', 'OOP', 'Testing'] },
  { id: 'frontend-developer', title: 'Frontend Developer', icon: Smartphone, color: '#06b6d4',
    skills: ['React', 'JavaScript', 'CSS', 'Accessibility', 'Performance'] },
  { id: 'backend-developer', title: 'Backend Developer', icon: Server, color: '#10b981',
    skills: ['APIs', 'Databases', 'Caching', 'Security', 'Scalability'] },
  { id: 'uiux-designer', title: 'UI/UX Designer', icon: PenTool, color: '#f472b6',
    skills: ['User research', 'Wireframing', 'Prototyping', 'Design systems', 'Usability testing'] },
  { id: 'data-analyst', title: 'Data Analyst', icon: BarChart3, color: '#f59e0b',
    skills: ['SQL', 'Excel', 'Statistics', 'Visualisation', 'Python'] },
  { id: 'product-manager', title: 'Product Manager', icon: Briefcase, color: '#6366f1',
    skills: ['Prioritisation', 'Roadmaps', 'Metrics', 'Stakeholders', 'Discovery'] },
  { id: 'cybersecurity-analyst', title: 'Cybersecurity Analyst', icon: Shield, color: '#ef4444',
    skills: ['Networking', 'Threat modelling', 'SIEM', 'Incident response', 'OWASP'] },
  { id: 'devops-engineer', title: 'DevOps Engineer', icon: Cloud, color: '#14b8a6',
    skills: ['CI/CD', 'Docker', 'Kubernetes', 'Cloud', 'Monitoring'] },
];

export const getRole = (id) => JOB_ROLES.find((r) => r.id === id) || JOB_ROLES[0];

export const INTERVIEW_MODES = [
  { id: 'technical', title: 'Technical', desc: 'Role-specific knowledge, problem solving and practical scenarios.' },
  { id: 'hr', title: 'HR / Behavioural', desc: 'Motivation, teamwork, conflict and STAR-format stories.' },
  { id: 'mixed', title: 'Mixed', desc: 'A realistic blend of technical and behavioural questions.' },
];

export const DIFFICULTIES = ['Intern', 'Junior', 'Mid-level', 'Senior'];

export const CAREER_INTERESTS = [
  'Web Development', 'Mobile Apps', 'AI / Machine Learning', 'Data Science', 'Cloud Computing',
  'Cybersecurity', 'Game Development', 'UI/UX Design', 'Product Management', 'DevOps', 'Embedded Systems', 'FinTech',
];

export const FILLER_WORDS = ['um', 'uh', 'erm', 'ah', 'like', 'you know', 'basically', 'actually', 'literally', 'sort of', 'kind of', 'i mean'];
