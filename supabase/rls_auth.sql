-- PaceRun - Trava de Segurança RLS (Apenas Usuário Autenticado)
-- Execute este script no SQL Editor do Supabase para bloquear acessos anônimos.

alter table public.athletes enable row level security;
alter table public.workouts enable row level security;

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
