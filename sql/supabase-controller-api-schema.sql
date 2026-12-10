-- Controller bindings for the ti4-api Edge Function (old REST API).
-- Replaces the in-memory map the Railway server kept for
-- POST /api/register-controller and GET /api/bindings. Only the Edge Function
-- (service role) touches it: RLS is on with no policies, so the public anon key
-- can't read or write it.
create table if not exists public.tt_controller_bindings (
  controller_id text primary key,
  table_code text,
  player_bindings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.tt_controller_bindings enable row level security;
