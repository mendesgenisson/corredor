-- PaceRun - Schema Supabase (PostgreSQL)
-- Execute este script no SQL Editor do seu projeto Supabase.

create table if not exists public.athletes (
  id text primary key,
  name text not null,
  email text not null,
  phone text not null default '',
  avatar_url text not null default '',
  initial_weight_kg numeric,
  strava_url text,
  intervals_athlete_id text,
  intervals_api_key text,
  athlete_level text,
  ai_training_summary text,
  target_race text not null default '',
  target_date text not null default '',
  target_distance text not null default '',
  personal_records jsonb not null default '{}'::jsonb,
  pace_zones jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.workouts (
  id text primary key,
  athlete_id text not null references public.athletes(id) on delete cascade,
  scheduled_date text not null,
  title text not null,
  type text not null,
  estimated_distance_km numeric not null default 0,
  blocks jsonb not null default '{}'::jsonb,
  coach_notes text,
  status text not null default 'pending',
  log jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_workouts_athlete_date
  on public.workouts (athlete_id, scheduled_date);

-- Habilita Row Level Security (RLS)
alter table public.athletes enable row level security;
alter table public.workouts enable row level security;

-- Políticas de acesso restritas a usuários autenticados via Supabase Auth.
drop policy if exists "pacerun_athletes_mvp_all" on public.athletes;
drop policy if exists "pacerun_athletes_authenticated" on public.athletes;
create policy "pacerun_athletes_authenticated"
  on public.athletes
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "pacerun_workouts_mvp_all" on public.workouts;
drop policy if exists "pacerun_workouts_authenticated" on public.workouts;
create policy "pacerun_workouts_authenticated"
  on public.workouts
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
