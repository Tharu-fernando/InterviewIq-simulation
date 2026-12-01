import crypto from 'node:crypto';
import { config } from './config.js';
import { users, sessions } from './store/index.js';

// Every demo login gets its own throwaway account, so visitors never see each other's data
// (CVs, transcripts) or share one AI quota. Accounts are marked with app_metadata.demo
// (only the secret key can set app_metadata) and deleted after DEMO_TTL_MS.
const DEMO_EMAIL_DOMAIN = 'demo.interviewiq.app';
const LEGACY_DEMO_EMAIL = 'demo@interviewiq.app'; // the old shared account; removed by the cleanup
const DEMO_TTL_MS = 24 * 60 * 60_000;
const CLEANUP_EVERY_MS = 60 * 60_000;
const DEMO_PROFILE = { name: 'Demo Student', university: 'University of Colombo' };
const DEMO_DETAILS = {
  headline: 'Final-year Computer Science undergraduate',
  skills: ['React', 'Python', 'SQL', 'Git'],
  interests: ['Web Development', 'AI / Machine Learning'],
};

const newDemoEmail = () => `demo-${crypto.randomUUID()}@${DEMO_EMAIL_DOMAIN}`;

/**
 * Creates a fresh demo account (confirmed, with sample interview history) and returns its
 * Supabase session tokens ({ access_token, refresh_token }) for the browser to adopt.
 */
export async function demoSession() {
  if (config.store === 'memory') {
    const id = crypto.randomUUID();
    const email = newDemoEmail();
    await setUp(id, email);
    return { access_token: `test|${id}|${email}`, refresh_token: null };
  }

  const { createClient } = await import('@supabase/supabase-js');
  const { supabase: admin } = await import('./store/supabase.js');
  removeExpiredDemoAccounts(admin).catch((err) => console.warn(`[demo] cleanup failed: ${err.message}`));

  const email = newDemoEmail();
  // Random and never stored: the visitor only ever gets the session tokens.
  const password = crypto.randomBytes(32).toString('base64url');
  const created = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: DEMO_PROFILE, app_metadata: { demo: true },
  });
  if (created.error) throw new Error(`Could not create a demo account: ${created.error.message}`);
  const id = created.data.user.id;

  // A separate, throwaway client: signing in on the admin client would make its
  // database calls run as the demo user instead of with the secret key.
  const authClient = createClient(config.supabase.url, config.supabase.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const res = await authClient.auth.signInWithPassword({ email, password });
  if (res.error) {
    await admin.auth.admin.deleteUser(id).catch(() => {});
    throw new Error(`Demo login failed: ${res.error.message}`);
  }

  await setUp(id, email);
  return { access_token: res.data.session.access_token, refresh_token: res.data.session.refresh_token };
}

/** Create the demo profile and sample history. */
async function setUp(id, email) {
  await users.ensure({ id, email, ...DEMO_PROFILE });
  await users.update(id, DEMO_DETAILS);
  await seedDemoSessions(id);
}

/** Delete demo accounts older than DEMO_TTL_MS (profiles and sessions go with them: ON DELETE CASCADE). At most once an hour. */
let lastCleanup = 0;
async function removeExpiredDemoAccounts(admin) {
  if (Date.now() - lastCleanup < CLEANUP_EVERY_MS) return;
  lastCleanup = Date.now();
  const cutoff = Date.now() - DEMO_TTL_MS;
  const expired = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) {
      const isDemo = u.app_metadata?.demo === true || u.email === LEGACY_DEMO_EMAIL;
      if (isDemo && Date.parse(u.created_at) < cutoff) expired.push(u.id);
    }
    if (data.users.length < 1000) break;
  }
  for (const id of expired) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.warn(`[demo] could not delete expired demo account ${id}: ${error.message}`);
  }
}

async function seedDemoSessions(userId) {
  const now = Date.now();
  const day = 86400000;
  const mk = (i, roleId, mode, overall, rel, str, dep, com, wpm, fillers) => ({
    id: `demo-${userId}-${i}`,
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
