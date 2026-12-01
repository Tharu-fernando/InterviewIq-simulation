import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

// Load server/.env if present (Node's built-in loader, no dotenv needed).
// Tests set STORE=memory and skip the file so they never touch the real project.
const envFile = path.join(SERVER_ROOT, '.env');
if (process.env.STORE !== 'memory' && fs.existsSync(envFile)) process.loadEnvFile(envFile);

const env = process.env;
const supabaseUrl = (env.SUPABASE_URL || '').replace(/\/$/, '');

export const config = {
  port: Number(env.PORT) || 4000,
  isProd: env.NODE_ENV === 'production',
  corsOrigin: env.CORS_ORIGIN || null,
  distDir: path.join(PROJECT_ROOT, 'dist'),

  // "supabase" (default) or "memory" (in-process store + fake auth, for automated tests only).
  store: (env.STORE || 'supabase').toLowerCase(),

  supabase: {
    url: supabaseUrl,
    secretKey: env.SUPABASE_SECRET_KEY || '',
    jwksUrl: env.SUPABASE_JWKS_URL || (supabaseUrl && `${supabaseUrl}/auth/v1/.well-known/jwks.json`),
    issuer: supabaseUrl && `${supabaseUrl}/auth/v1`,
  },

  ai: {
    // claude | deepseek | mock | auto. "auto" (default) picks Claude if ANTHROPIC_API_KEY is set,
    // otherwise DeepSeek if DEEPSEEK_API_KEY is set, otherwise the offline evaluator (mock).
    // AI_MODE is the older name for the same setting.
    provider: (env.AI_PROVIDER || env.AI_MODE || 'auto').toLowerCase(),
    claudeModel: env.CLAUDE_MODEL || 'claude-opus-5-5',
    hasAnthropicKey: Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN),
    deepseekModel: env.DEEPSEEK_MODEL || 'deepseek-flash',
    deepseekBaseUrl: (env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, ''),
    deepseekKey: env.DEEPSEEK_API_KEY || '',
  },
};

if (config.store === 'supabase' && (!config.supabase.url || !config.supabase.secretKey)) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY. Copy server/.env.example to server/.env and fill them in.');
}

/** Which AI provider to use: "claude", "deepseek" or "mock". */
export function aiProvider() {
  const { provider, hasAnthropicKey, deepseekKey } = config.ai;
  if (provider === 'auto') return hasAnthropicKey ? 'claude' : deepseekKey ? 'deepseek' : 'mock';
  if (provider === 'deepseek' && !deepseekKey) {
    console.warn('[ai] AI_PROVIDER=deepseek but DEEPSEEK_API_KEY is empty: using the offline evaluator.');
    return 'mock';
  }
  if (['claude', 'deepseek', 'mock'].includes(provider)) return provider;
  console.warn(`[ai] Unknown AI_PROVIDER "${provider}": using the offline evaluator.`);
  return 'mock';
}
