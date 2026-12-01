-- InterviewIQ schema for Supabase.
-- Run once: Supabase dashboard → SQL Editor → New query → paste this file → Run.
-- Safe to run again (uses IF NOT EXISTS / OR REPLACE / DROP POLICY IF EXISTS).

-- Profiles: one row per Supabase Auth user. Created by the API on first login.
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  name        text not null default '',
  university  text not null default '',
  headline    text not null default '',
  bio         text not null default '',
  target_role text not null default 'software-engineer',
  interests   jsonb not null default '[]'::jsonb,
  skills      jsonb not null default '[]'::jsonb,
  cv_meta     jsonb,          -- { name, size, uploadedAt, parsed }
  cv_text     text,           -- extracted CV text, used to personalise questions
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Interview sessions. `data` holds the full session document (questions, answers, report).
create table if not exists public.sessions (
  id         text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  status     text not null check (status in ('in-progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data       jsonb not null
);
create index if not exists sessions_user_created_idx on public.sessions (user_id, created_at desc);

-- Keep updated_at current.
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
drop trigger if exists sessions_updated_at on public.sessions;
create trigger sessions_updated_at before update on public.sessions
  for each row execute function public.set_updated_at();

-- Row Level Security. The API uses the secret key (which bypasses RLS) and checks ownership itself;
-- these policies make sure the public publishable key can only ever reach a user's own rows.
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;

drop policy if exists "Own profile: read" on public.profiles;
create policy "Own profile: read" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Own profile: update" on public.profiles;
create policy "Own profile: update" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Own sessions: all" on public.sessions;
create policy "Own sessions: all" on public.sessions
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors get no access at all.
revoke all on public.profiles, public.sessions from anon;
