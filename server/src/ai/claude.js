/**
 * Claude provider (Anthropic Messages API). Prompts live in ./engine.js.
 * Uses structured outputs, so the response always matches the JSON schema.
 */
import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { createEngine } from './engine.js';

const client = new Anthropic({ timeout: 120_000, maxRetries: 2 });

// Models that accept the server-side refusal fallback (`fallbacks: "default"`).
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-1', 'claude-fable-5-2']);

/** One structured-output call. Throws on refusal / truncation so the caller can fall back to the mock. */
async function ask({ system, prompt, schema, effort = 'medium', maxTokens = 16000 }) {
  const model = config.ai.claudeModel;
  const useFallback = FALLBACK_MODELS.has(model);
  const res = await client.beta.messages.create({
    model,
    max_tokens: maxTokens,
    ...(useFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
    system,
    output_config: { effort, format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content: prompt }],
  });

  if (res.stop_reason === 'refusal') throw new Error(`Claude declined the request (${res.stop_details?.category ?? 'no category'})`);
  if (res.stop_reason === 'max_tokens') throw new Error('Claude response was cut off (max_tokens)');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

export const { generateQuestions, getFollowUp, evaluateAnswer, buildReport, extractCvSkills } = createEngine(ask);
