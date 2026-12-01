// Mock question bank. In production these come from the AI backend (LLM),
// generated from the selected role + parsed CV. `keyPoints` are what a good
// answer should mention – used by the mock evaluator to detect missing points.

const HR_QUESTIONS = [
  { text: 'Tell me about yourself and why you are interested in this role.',
    keyPoints: ['background', 'experience', 'skills', 'motivation', 'goal'] },
  { text: 'Describe a time you worked in a team and faced a disagreement. How did you handle it?',
    keyPoints: ['situation', 'task', 'action', 'result', 'communicat', 'listen'] },
  { text: 'What is your biggest weakness, and what are you doing to improve it?',
    keyPoints: ['weakness', 'improve', 'example', 'progress', 'learn'] },
  { text: 'Tell me about a project you are most proud of.',
    keyPoints: ['project', 'role', 'challenge', 'result', 'impact', 'learn'] },
  { text: 'How do you handle tight deadlines and pressure?',
    keyPoints: ['priorit', 'plan', 'communicat', 'example', 'result'] },
  { text: 'Where do you see yourself in five years?',
    keyPoints: ['growth', 'skill', 'goal', 'company', 'contribut'] },
  { text: 'Describe a situation where you failed. What did you learn?',
    keyPoints: ['situation', 'mistake', 'action', 'learn', 'change'] },
];

const TECH = {
  'software-engineer': [
    { text: 'Explain the difference between a process and a thread.', keyPoints: ['memory', 'share', 'process', 'thread', 'context switch', 'concurren'] },
    { text: 'How would you design a URL shortener like bit.ly?', keyPoints: ['hash', 'database', 'scal', 'cache', 'collision', 'redirect'] },
    { text: 'What is the time complexity of searching in a balanced binary search tree, and why?', keyPoints: ['log', 'height', 'balanced', 'compare', 'half'] },
    { text: 'Explain the SOLID principles with an example.', keyPoints: ['single responsibility', 'open', 'liskov', 'interface', 'dependency'] },
    { text: 'How do you approach writing tests for your code?', keyPoints: ['unit', 'integration', 'edge case', 'mock', 'coverage', 'automat'] },
  ],
  'frontend-developer': [
    { text: 'What happens in the browser when you type a URL and press enter?', keyPoints: ['dns', 'request', 'html', 'parse', 'render', 'dom'] },
    { text: 'Explain the React component lifecycle and how hooks map to it.', keyPoints: ['mount', 'update', 'unmount', 'useeffect', 'state', 'cleanup'] },
    { text: 'How would you improve the performance of a slow React page?', keyPoints: ['memo', 'lazy', 'bundle', 'render', 'profil', 'image'] },
    { text: 'How do you make a web application accessible?', keyPoints: ['semantic', 'aria', 'keyboard', 'contrast', 'screen reader', 'alt'] },
    { text: 'Explain the CSS box model and the difference between flexbox and grid.', keyPoints: ['margin', 'padding', 'border', 'flex', 'grid', 'dimension'] },
  ],
  'backend-developer': [
    { text: 'What is the difference between SQL and NoSQL databases? When would you use each?', keyPoints: ['schema', 'relation', 'scal', 'consisten', 'document', 'transaction'] },
    { text: 'How would you design a RESTful API for a library system?', keyPoints: ['resource', 'endpoint', 'get', 'post', 'status code', 'auth'] },
    { text: 'Explain how you would secure an API.', keyPoints: ['authentication', 'authori', 'token', 'https', 'rate limit', 'validat'] },
    { text: 'What is caching and where would you apply it?', keyPoints: ['cache', 'redis', 'invalidat', 'ttl', 'latency', 'database'] },
    { text: 'What are database indexes and what are their trade-offs?', keyPoints: ['index', 'read', 'write', 'storage', 'b-tree', 'query'] },
  ],
  'uiux-designer': [
    { text: 'Walk me through your design process.', keyPoints: ['research', 'define', 'ideate', 'prototype', 'test', 'iterate'] },
    { text: 'How do you conduct user research for a new product?', keyPoints: ['interview', 'survey', 'persona', 'goal', 'pain point', 'insight'] },
    { text: 'How do you handle stakeholder feedback that conflicts with user needs?', keyPoints: ['data', 'user', 'communicat', 'compromise', 'test', 'evidence'] },
    { text: 'What makes a good design system?', keyPoints: ['component', 'consisten', 'token', 'document', 'reusab', 'accessib'] },
    { text: 'How do you measure the success of a design?', keyPoints: ['metric', 'usability', 'conversion', 'feedback', 'task', 'goal'] },
  ],
  'data-analyst': [
    { text: 'Explain the difference between INNER JOIN and LEFT JOIN.', keyPoints: ['match', 'all rows', 'left', 'null', 'table'] },
    { text: 'How would you handle missing values in a dataset?', keyPoints: ['remove', 'impute', 'mean', 'median', 'pattern', 'bias'] },
    { text: 'Tell me how you would analyse a sudden drop in website sales.', keyPoints: ['segment', 'time', 'data', 'hypothes', 'channel', 'root cause'] },
    { text: 'What is the difference between correlation and causation?', keyPoints: ['relationship', 'cause', 'confound', 'experiment', 'example'] },
    { text: 'How do you choose the right chart for your data?', keyPoints: ['audience', 'comparison', 'trend', 'distribution', 'bar', 'line'] },
  ],
};

// Fallback for roles without a dedicated bank
const GENERIC_TECH = [
  { text: 'What core tools and technologies do you use in this field, and why?', keyPoints: ['tool', 'experience', 'reason', 'example', 'trade-off'] },
  { text: 'Describe a complex technical problem you solved recently.', keyPoints: ['problem', 'approach', 'solution', 'result', 'learn'] },
  { text: 'How do you keep your skills up to date?', keyPoints: ['learn', 'course', 'project', 'community', 'practice'] },
  { text: 'Explain a key concept in your field to a non-technical person.', keyPoints: ['simple', 'analogy', 'example', 'clear'] },
  { text: 'What best practices do you follow to ensure quality in your work?', keyPoints: ['review', 'test', 'document', 'standard', 'feedback'] },
];

export const FOLLOW_UP_TEMPLATES = {
  short: [
    'Could you expand on that a little more? Maybe give a concrete example?',
    'That is a good start. Can you walk me through a specific situation where you applied this?',
  ],
  missing: (point) => [
    `You didn't mention ${point}. How does that fit into your answer?`,
    `Interesting. How would ${point} play a role here?`,
  ],
  good: [
    'Great answer. What was the most challenging part of that?',
    'Nice. If you had to do it again, what would you do differently?',
  ],
};

export function getQuestionBank(roleId, mode) {
  const tech = TECH[roleId] || GENERIC_TECH;
  if (mode === 'technical') return tech;
  if (mode === 'hr') return HR_QUESTIONS;
  // mixed: interleave
  const mixed = [];
  for (let i = 0; i < Math.max(tech.length, HR_QUESTIONS.length); i++) {
    if (HR_QUESTIONS[i]) mixed.push({ ...HR_QUESTIONS[i], type: 'hr' });
    if (tech[i]) mixed.push({ ...tech[i], type: 'technical' });
  }
  return mixed;
}
