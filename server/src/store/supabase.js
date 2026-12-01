/**
 * Data store backed by Supabase Postgres (tables in supabase/migrations).
 * Uses the secret key, which bypasses Row Level Security, so every query here
 * filters by the authenticated user's id itself.
 */
import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';

export const supabase = createClient(config.supabase.url, config.supabase.secretKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/** Turn a Supabase error into a thrown Error (logged server-side, generic 500 for the client). */
function check({ data, error }, what) {
  if (error) {
    const hint = error.code === 'PGRST205' ? ' (run supabase/migrations/*.sql in the Supabase SQL Editor)'
      : error.code === '42501' ? ' (run supabase/migrations/20261201000100_grants.sql in the Supabase SQL Editor)' : '';
    throw Object.assign(new Error(`Supabase ${what} failed: ${error.message}${hint}`), { code: error.code });
  }
  return data;
}

const PROFILE_COLS = {
  name: 'name', university: 'university', headline: 'headline', bio: 'bio',
  targetRole: 'target_role', interests: 'interests', skills: 'skills',
};

export const users = {
  async byId(id) {
    return check(await supabase.from('profiles').select('*').eq('id', id).maybeSingle(), 'load profile');
  },
  /** Create the profile row on first login (no-op if it exists), then return it. */
  async ensure({ id, email, name = '', university = '' }) {
    const existing = await users.byId(id);
    if (existing) return existing;
    check(await supabase.from('profiles').upsert(
      { id, email, name: name || email.split('@')[0], university },
      { onConflict: 'id', ignoreDuplicates: true },
    ), 'create profile');
    return users.byId(id);
  },
  async update(id, patch) {
    const row = {};
    for (const [k, col] of Object.entries(PROFILE_COLS)) if (patch[k] !== undefined) row[col] = patch[k];
    if ('cv' in patch && patch.cv === null) Object.assign(row, { cv_meta: null, cv_text: null });
    if (!Object.keys(row).length) return users.byId(id);
    return check(await supabase.from('profiles').update(row).eq('id', id).select('*').single(), 'update profile');
  },
  async setCv(id, meta, text) {
    return check(await supabase.from('profiles').update({ cv_meta: meta, cv_text: text }).eq('id', id).select('*').single(), 'save CV');
  },
};

export const sessions = {
  async list(userId) {
    const rows = check(await supabase.from('sessions').select('data').eq('user_id', userId).order('created_at', { ascending: false }), 'list sessions');
    return rows.map((r) => r.data);
  },
  async get(userId, id) {
    const row = check(await supabase.from('sessions').select('data').eq('id', id).eq('user_id', userId).maybeSingle(), 'load session');
    return row?.data ?? null;
  },
  async owner(id) {
    const row = check(await supabase.from('sessions').select('user_id').eq('id', id).maybeSingle(), 'check session owner');
    return row?.user_id ?? null;
  },
  async upsert(userId, session) {
    const createdAt = session.createdAt || new Date().toISOString();
    const data = { ...session, createdAt };
    const row = check(await supabase.from('sessions').upsert(
      { id: session.id, user_id: userId, status: session.status || 'in-progress', created_at: createdAt, data },
      { onConflict: 'id' },
    ).select('data').single(), 'save session');
    return row.data;
  },
  async remove(userId, id) {
    const rows = check(await supabase.from('sessions').delete().eq('id', id).eq('user_id', userId).select('id'), 'delete session');
    return rows.length > 0;
  },
};
