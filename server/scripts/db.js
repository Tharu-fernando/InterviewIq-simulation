// Read-only look at the Supabase database (uses SUPABASE_URL / SUPABASE_SECRET_KEY from server/.env).
//   npm run db                -> row counts, users and latest interviews
//   npm run db -- profiles    -> all rows of one table (profiles | sessions)
//   npm run db -- auth        -> Supabase Auth accounts (email, confirmed, last sign-in)
// For anything else use the Supabase dashboard: Table Editor or SQL Editor.
import { supabase } from '../src/store/supabase.js';
import { config } from '../src/config.js';

const arg = (process.argv[2] || '').trim();

const short = (v) => {
  if (v && typeof v === 'object') v = JSON.stringify(v);
  return typeof v === 'string' && v.length > 60 ? `${v.slice(0, 57)}...` : v;
};
const show = (rows) => (rows.length ? console.table(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, short(v)])))) : console.log('  (no rows)'));

async function q(builder, what) {
  const { data, error, count } = await builder;
  if (error) {
    console.error(`Could not read ${what}: ${error.message || error.code || 'unknown error'}`);
    if (error.code === 'PGRST205') console.error('The tables do not exist yet: run supabase/migrations/*.sql in the Supabase SQL Editor.');
    if (error.code === '42501' || /permission denied/i.test(error.message || '')) console.error('No table access: run supabase/migrations/20261201000100_grants.sql in the Supabase SQL Editor.');
    process.exit(1);
  }
  return { data, count };
}

console.log(`Supabase project: ${config.supabase.url}\n`);

if (arg === 'auth') {
  const { data, error } = await supabase.auth.admin.listUsers({ perPage: 200 });
  if (error) throw error;
  show(data.users.map((u) => ({ id: u.id, email: u.email, confirmed: Boolean(u.email_confirmed_at), created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })));
} else if (arg === 'profiles' || arg === 'sessions') {
  const cols = arg === 'profiles' ? 'id, email, name, university, target_role, skills, interests, cv_meta, created_at' : 'id, user_id, status, created_at, updated_at, data';
  show((await q(supabase.from(arg).select(cols).order('created_at', { ascending: false }), arg)).data);
} else if (!arg) {
  for (const t of ['profiles', 'sessions']) {
    const { count } = await q(supabase.from(t).select('*', { count: 'exact', head: true }), t);
    console.log(`${t}: ${count} row(s)`);
  }
  console.log('\nUsers:');
  show((await q(supabase.from('profiles').select('id, email, name, target_role, skills, created_at').order('created_at'), 'profiles')).data);
  console.log('\nLatest interviews:');
  const { data } = await q(supabase.from('sessions').select('id, user_id, status, created_at, data->roleId, data->report->scores->overall').order('created_at', { ascending: false }).limit(20), 'sessions');
  show(data.map((r) => ({ id: r.id, user_id: r.user_id, status: r.status, created_at: r.created_at, role: r.roleId, score: r.overall })));
} else {
  console.error('Usage: npm run db [-- profiles | sessions | auth]');
  process.exitCode = 1;
}
