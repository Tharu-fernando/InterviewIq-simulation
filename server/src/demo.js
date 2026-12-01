import crypto from 'node:crypto';
import { config } from './config.js';
import { users, sessions } from './store/index.js';

export const DEMO_EMAIL = 'demo@interviewiq.app';
const DEMO_PROFILE = { name: 'Demo Student', university: 'University of Colombo' };
const DEMO_DETAILS = {
  headline: 'Final-year Computer Science undergraduate',
  skills: ['React', 'Python', 'SQL', 'Git'],
  interests: ['Web Development', 'AI / Machine Learning'],
};

/**
 * Logs in as the shared demo account and returns Supabase session tokens
 * ({ access_token, refresh_token }) for the browser to adopt.
 * The account (confirmed, with sample interview history) is created on first use.
 */
export async function demoSession() {
  if (config.store === 'memory') {
    const id = '00000000-0000-4000-8000-000000000001';
    await setUp(id);
    return { access_token: `test|${id}|${DEMO_EMAIL}`, refresh_token: null };
  }

  const { createClient } = await import('@supabase/supabase-js');
  const { supabase: admin } = await import('./store/supabase.js');
  // A separate, throwaway client: signing in on the admin client would make its
  // database calls run as the demo user instead of with the secret key.
  const authClient = () => createClient(config.supabase.url, config.supabase.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  // Password derived from the secret key: nobody needs to know it, and it is stable across restarts.
  const password = crypto.createHmac('sha256', config.supabase.secretKey).update('interviewiq-demo').digest('base64url');

  let res = await authClient().auth.signInWithPassword({ email: DEMO_EMAIL, password });
  if (res.error) {
    const created = await admin.auth.admin.createUser({ email: DEMO_EMAIL, password, email_confirm: true, user_metadata: DEMO_PROFILE });
    if (created.error) {
      // Exists already but with another password (e.g. the secret key was rotated): reset it.
      const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const existing = !error && data.users.find((u) => u.email === DEMO_EMAIL);
      if (!existing) throw new Error(`Could not create the demo account: ${created.error.message}`);
      const upd = await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
      if (upd.error) throw new Error(`Could not reset the demo account: ${upd.error.message}`);
    }
    res = await authClient().auth.signInWithPassword({ email: DEMO_EMAIL, password });
    if (res.error) throw new Error(`Demo login failed: ${res.error.message}`);
  }

  await setUp(res.data.user.id);
  return { access_token: res.data.session.access_token, refresh_token: res.data.session.refresh_token };
}

/** Create the demo profile and sample history the first time. */
async function setUp(id) {
  if (await users.byId(id)) return;
  await users.ensure({ id, email: DEMO_EMAIL, ...DEMO_PROFILE });
  await users.update(id, DEMO_DETAILS);
  await seedDemoSessions(id);
}

async function seedDemoSessions(userId) {
  const now = Date.now();
  const day = 86400000;
  const mk = (i, roleId, mode, overall, rel, str, dep, com, wpm, fillers) => ({
    id: `demo-${userId.slice(0, 8)}-${i}`,
    demo: true,
    roleId,
    mode,
    difficulty: 'Junior',
    status: 'completed',
    createdAt: new Date(now - (6 - i) * 4 * day).toISOString(),
    durationSec: 900 + i * 60,
    answers: [],
    report: {
      scores: { overall, relevance: rel, structure: str, depth: dep, communication: com },
      speech: {
        words: 1200, durationSec: 540, wpm,
        paceLabel: wpm > 160 ? 'Slightly fast' : wpm < 120 ? 'Slightly slow' : 'Ideal',
        fillerCount: fillers, fillerBreakdown: { um: Math.ceil(fillers / 2), like: Math.floor(fillers / 2) },
        fillerRate: Number(((fillers / 1200) * 100).toFixed(1)), longPauses: Math.max(0, 6 - i), clarity: 70 + i * 3,
      },
      strengths: ['Answer relevance'],
      weaknesses: ['Answer structure'],
      missedTopics: ['scalability', 'result'],
      suggestions: ['Practise the STAR method for behavioural answers.'],
      recommended: [],
    },
  });
  for (const s of [
    mk(1, 'software-engineer', 'hr', 52, 58, 45, 50, 55, 172, 18),
    mk(2, 'software-engineer', 'technical', 58, 63, 50, 55, 62, 165, 14),
    mk(3, 'frontend-developer', 'mixed', 64, 70, 58, 60, 66, 158, 11),
    mk(4, 'software-engineer', 'technical', 71, 76, 66, 68, 72, 150, 8),
  ]) await sessions.upsert(userId, s);
}
