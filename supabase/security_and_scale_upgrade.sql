-- ============================================================================
-- PaceRun - Upgrade de Segurança (RLS por Dono + Tabela Privada de Chaves)
-- e Escalabilidade (Índices + Filtro de Treinos Pendentes)
-- ============================================================================
-- Execute este script no SQL Editor do seu projeto Supabase (é 100% idempotente).

-- 1. Tabela privada para chaves sensíveis (Intervals.icu / Garmin)
create table if not exists public.athlete_secrets (
  athlete_id text primary key references public.athletes(id) on delete cascade,
  intervals_athlete_id text,
  intervals_api_key text,
  updated_at timestamptz not null default now()
);

-- Migra chaves já existentes de public.athletes para public.athlete_secrets
insert into public.athlete_secrets (athlete_id, intervals_athlete_id, intervals_api_key, updated_at)
select id, intervals_athlete_id, intervals_api_key, now()
from public.athletes
where intervals_api_key is not null or intervals_athlete_id is not null
on conflict (athlete_id) do update
set
  intervals_athlete_id = coalesce(excluded.intervals_athlete_id, public.athlete_secrets.intervals_athlete_id),
  intervals_api_key = coalesce(excluded.intervals_api_key, public.athlete_secrets.intervals_api_key),
  updated_at = now();

-- Limpa a API key da tabela pública athletes para que outros usuários nunca a leiam
update public.athletes
set intervals_api_key = null
where intervals_api_key is not null;

-- 2. Índices de performance (e-mail case-insensitive, Feed e Delta Sync)
create index if not exists idx_athletes_email_lower
  on public.athletes (lower(email));

create index if not exists idx_workouts_status_date
  on public.workouts (status, scheduled_date desc);

create index if not exists idx_workouts_updated_at
  on public.workouts (updated_at desc);

-- 3. Ativa RLS em todas as tabelas
alter table public.athletes enable row level security;
alter table public.workouts enable row level security;
alter table public.athlete_secrets enable row level security;

-- 4. RLS de public.athletes:
--    - SELECT: qualquer usuário autenticado (para Feed e grupos da Terra-Média)
--    - INSERT / UPDATE / DELETE: apenas o próprio dono (pelo e-mail do JWT)
drop policy if exists "pacerun_athletes_mvp_all" on public.athletes;
drop policy if exists "pacerun_athletes_authenticated" on public.athletes;
drop policy if exists "pacerun_athletes_select_authenticated" on public.athletes;
drop policy if exists "pacerun_athletes_insert_own" on public.athletes;
drop policy if exists "pacerun_athletes_update_own" on public.athletes;
drop policy if exists "pacerun_athletes_delete_own" on public.athletes;

create policy "pacerun_athletes_select_authenticated"
  on public.athletes
  for select
  to authenticated
  using (auth.role() = 'authenticated');

create policy "pacerun_athletes_insert_own"
  on public.athletes
  for insert
  to authenticated
  with check (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create policy "pacerun_athletes_update_own"
  on public.athletes
  for update
  to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create policy "pacerun_athletes_delete_own"
  on public.athletes
  for delete
  to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- 5. RLS de public.athlete_secrets:
--    - SELECT / INSERT / UPDATE / DELETE: EXCLUSIVAMENTE o próprio dono!
drop policy if exists "pacerun_secrets_own_all" on public.athlete_secrets;

create policy "pacerun_secrets_own_all"
  on public.athlete_secrets
  for all
  to authenticated
  using (
    exists (
      select 1 from public.athletes a
      where a.id = athlete_secrets.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  )
  with check (
    exists (
      select 1 from public.athletes a
      where a.id = athlete_secrets.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

-- 6. RLS de public.workouts:
--    - SELECT: seus próprios treinos (todos) OU treinos CONCLUÍDOS dos amigos (para o Feed e Mapa)
--    - INSERT / UPDATE / DELETE: EXCLUSIVAMENTE seus próprios treinos!
drop policy if exists "pacerun_workouts_mvp_all" on public.workouts;
drop policy if exists "pacerun_workouts_authenticated" on public.workouts;
drop policy if exists "pacerun_workouts_select_own_or_completed" on public.workouts;
drop policy if exists "pacerun_workouts_insert_own" on public.workouts;
drop policy if exists "pacerun_workouts_update_own" on public.workouts;
drop policy if exists "pacerun_workouts_delete_own" on public.workouts;

create policy "pacerun_workouts_select_own_or_completed"
  on public.workouts
  for select
  to authenticated
  using (
    status = 'completed'
    or exists (
      select 1 from public.athletes a
      where a.id = workouts.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

create policy "pacerun_workouts_insert_own"
  on public.workouts
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.athletes a
      where a.id = workouts.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

create policy "pacerun_workouts_update_own"
  on public.workouts
  for update
  to authenticated
  using (
    exists (
      select 1 from public.athletes a
      where a.id = workouts.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  )
  with check (
    exists (
      select 1 from public.athletes a
      where a.id = workouts.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

create policy "pacerun_workouts_delete_own"
  on public.workouts
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.athletes a
      where a.id = workouts.athlete_id
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );
