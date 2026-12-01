/**
 * Picks the AI provider (Claude, DeepSeek or the offline mock; see aiProvider() in config.js).
 * With a real provider, any failed call (network, rate limit, refusal, bad output, empty balance)
 * falls back to the offline mock so an interview never gets stuck.
 */
import { aiProvider, config } from '../config.js';
import * as mock from './mock.js';

const provider = aiProvider();
const LABEL = { claude: 'Claude', deepseek: 'DeepSeek' };
const impl = provider === 'claude' ? await import('./claude.js')
  : provider === 'deepseek' ? await import('./deepseek.js')
    : null;

export const aiStatus = () => ({
  provider,
  model: provider === 'claude' ? config.ai.claudeModel : provider === 'deepseek' ? config.ai.deepseekModel : null,
});

function withFallback(name) {
  return async (...args) => {
    if (!impl) return mock[name](...args);
    try {
      return await impl[name](...args);
    } catch (err) {
      console.warn(`[ai] ${LABEL[provider]} ${name} failed, using offline fallback: ${err?.message || err}`);
      return mock[name](...args);
    }
  };
}

export const generateQuestions = withFallback('generateQuestions');
export const getFollowUp = withFallback('getFollowUp');
export const evaluateAnswer = withFallback('evaluateAnswer');
export const buildReport = withFallback('buildReport');
export const extractCvSkills = withFallback('extractCvSkills');
