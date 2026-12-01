-- Table privileges. Run after 20261201000000_init.sql (SQL Editor → New query → paste → Run).
-- Newer Supabase projects don't grant access to new tables automatically, so it is done here.
-- Safe to run again.

-- The API server (secret key = service_role). It bypasses RLS and filters by user itself.
grant select, insert, update, delete on public.profiles, public.sessions to service_role;

-- Logged-in users (publishable key + their own token): read-only, and RLS limits them to their own rows.
-- All writes go through the API so its validation and size limits can't be skipped.
grant select on public.profiles, public.sessions to authenticated;
revoke insert, update, delete on public.profiles, public.sessions from authenticated;

-- Signed-out visitors: nothing.
revoke all on public.profiles, public.sessions from anon;
