-- Table privileges. Run after 20261201000000_init.sql (SQL Editor → New query → paste → Run).
-- Newer Supabase projects don't grant access to new tables automatically, so it is done here.
-- Safe to run again.

-- The API server (secret key = service_role). It bypasses RLS and filters by user itself.
grant select, insert, update, delete on public.profiles, public.sessions to service_role;

-- Logged-in users (publishable key + their own token). RLS policies limit them to their own rows.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;

-- Signed-out visitors: nothing.
revoke all on public.profiles, public.sessions from anon;
