-- Twilight Tracker: Metrics + Player History
--
-- Adds:
-- - tt_player_profiles: per-user public display name
-- - tt_game_sessions: one row per completed game
-- - tt_game_results: per-player results for a session
--
-- Run this in Supabase SQL Editor (Project → SQL Editor).

-- Extensions
create extension if not exists pgcrypto;

-- ============================================================================
-- PLAYER PROFILES
-- ============================================================================
create table if not exists public.tt_player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- Case-insensitive uniqueness to encourage consistent names
create unique index if not exists tt_player_profiles_display_name_ci_uq
  on public.tt_player_profiles (lower(display_name));

alter table public.tt_player_profiles enable row level security;

-- Allow any authenticated user to read the roster (no emails, just ids + display names)
create policy "tt_profiles_select_authenticated"
  on public.tt_player_profiles
  for select
  to authenticated
  using (true);

-- Only manage your own profile row
create policy "tt_profiles_insert_self"
  on public.tt_player_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "tt_profiles_update_self"
  on public.tt_player_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- GAME SESSIONS
-- ============================================================================
create table if not exists public.tt_game_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id) on delete restrict,

  played_at date not null,
  duration_minutes integer null,
  room_code text null,
  notes text null
);

create index if not exists tt_game_sessions_created_by_idx
  on public.tt_game_sessions (created_by);

create index if not exists tt_game_sessions_played_at_idx
  on public.tt_game_sessions (played_at);

alter table public.tt_game_sessions enable row level security;

-- Select sessions you created OR where you are a participant.
create policy "tt_sessions_select_creator_or_participant"
  on public.tt_game_sessions
  for select
  to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1
      from public.tt_game_results r
      where r.session_id = tt_game_sessions.id
        and r.player_profile_id = auth.uid()
    )
  );

-- Insert sessions only as yourself
create policy "tt_sessions_insert_creator"
  on public.tt_game_sessions
  for insert
  to authenticated
  with check (created_by = auth.uid());

-- Update/delete only sessions you created
create policy "tt_sessions_update_creator"
  on public.tt_game_sessions
  for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "tt_sessions_delete_creator"
  on public.tt_game_sessions
  for delete
  to authenticated
  using (created_by = auth.uid());

-- ============================================================================
-- GAME RESULTS
-- ============================================================================
create table if not exists public.tt_game_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  session_id uuid not null references public.tt_game_sessions(id) on delete cascade,
  -- Nullable: allows logging games for players who haven't created accounts yet.
  -- Those rows can later be claimed by matching player_name to a user's display_name.
  player_profile_id uuid null references public.tt_player_profiles(user_id) on delete set null,

  player_name text not null,
  faction text not null,
  points integer not null,
  is_winner boolean not null default false
);

-- If you ran an earlier version, migrate player_profile_id to nullable.
alter table public.tt_game_results
  alter column player_profile_id drop not null;

-- Replace old uniqueness (session_id, player_profile_id) with a name-based uniqueness.
drop index if exists public.tt_game_results_session_player_uq;
create unique index if not exists tt_game_results_session_player_name_ci_uq
  on public.tt_game_results (session_id, lower(player_name));

create index if not exists tt_game_results_player_idx
  on public.tt_game_results (player_profile_id);

alter table public.tt_game_results enable row level security;

-- Select results if you're the creator of the session OR you're one of the participants.
create policy "tt_results_select_creator_or_participant"
  on public.tt_game_results
  for select
  to authenticated
  using (
    player_profile_id = auth.uid()
    or exists (
      select 1
      from public.tt_game_sessions s
      where s.id = tt_game_results.session_id
        and s.created_by = auth.uid()
    )
  );

-- Insert/update/delete results only for sessions you created
create policy "tt_results_insert_creator"
  on public.tt_game_results
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.tt_game_sessions s
      where s.id = tt_game_results.session_id
        and s.created_by = auth.uid()
    )
  );

create policy "tt_results_update_creator"
  on public.tt_game_results
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.tt_game_sessions s
      where s.id = tt_game_results.session_id
        and s.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.tt_game_sessions s
      where s.id = tt_game_results.session_id
        and s.created_by = auth.uid()
    )
  );

create policy "tt_results_delete_creator"
  on public.tt_game_results
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.tt_game_sessions s
      where s.id = tt_game_results.session_id
        and s.created_by = auth.uid()
    )
  );

-- ============================================================================
-- CLAIM PAST RESULTS
-- ============================================================================
-- Allows a logged-in user to claim any unclaimed game results where the saved
-- player_name matches their profile display_name (case-insensitive).
--
-- This is intentionally strict: it only auto-claims exact name matches to
-- encourage consistent naming.
create or replace function public.tt_claim_past_results()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_name text;
  v_updated integer;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select display_name into v_name
  from public.tt_player_profiles
  where user_id = v_uid;

  if v_name is null or length(trim(v_name)) = 0 then
    raise exception 'No display name set';
  end if;

  update public.tt_game_results r
  set player_profile_id = v_uid
  where r.player_profile_id is null
    and lower(r.player_name) = lower(v_name);

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke all on function public.tt_claim_past_results() from public;
grant execute on function public.tt_claim_past_results() to authenticated;
