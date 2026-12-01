-- Run after the earlier migrations (SQL Editor → New query → paste → Run). Safe to run again.
-- For databases set up before this change: logged-in users could write their own profile and
-- session rows directly with the publishable key, skipping the API's validation and size limits
-- (e.g. unlimited cv_text / skills, which end up in AI prompts). Browsers now only read; the API
-- (secret key) does every write.

revoke insert, update, delete on public.profiles, public.sessions from authenticated;
grant select on public.profiles, public.sessions to authenticated;

drop policy if exists "Own profile: update" on public.profiles;

drop policy if exists "Own sessions: all" on public.sessions;
drop policy if exists "Own sessions: read" on public.sessions;
create policy "Own sessions: read" on public.sessions
  for select to authenticated using ((select auth.uid()) = user_id);
