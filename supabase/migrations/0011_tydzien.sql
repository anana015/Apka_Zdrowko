-- 0011: zadania (ekran Tydzień), przeglądy tygodnia i kwartału, cele zdrowotne liczone z danych (wersja 0.15.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.15.0. Wymaga migracji 0010.
-- Można uruchomić ponownie bez szkody.

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  due_date date,
  due_time time,
  duration_min smallint check (duration_min between 5 and 1440),
  done_at timestamptz,
  goal_id uuid,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('week','quarter')),
  period_start date not null,
  answers jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_dzien on public.tasks (user_id, due_date);
create index if not exists reviews_okres on public.reviews (user_id, kind, period_start);

-- Cele zdrowotne: postęp liczony z wpisów (średni sen, nastrój, energia, stres, dni z bólem w ostatnich 30 dniach).
alter table public.goals add column if not exists metric text check (metric in ('sen','nastroj','energia','stres','bol'));
alter table public.goals add column if not exists metric_target numeric(5,1) check (metric_target between 0 and 31);
alter table public.goals drop constraint if exists goals_progress_mode_check;
alter table public.goals add constraint goals_progress_mode_check check (progress_mode in ('milestones','habits','manual','health'));

do $$
declare t text;
begin
  foreach t in array array['tasks','reviews'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.ustaw_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists wlasne_wiersze on public.%I', t);
    execute format($p$create policy wlasne_wiersze on public.%I
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()))$p$, t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Kontrola. Oczekiwany wynik: tabele = 2, bez_rls = 0, kolumny_celu = 2.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('tasks','reviews')) as tabele,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('tasks','reviews') and not c.relrowsecurity) as bez_rls,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'goals' and column_name in ('metric','metric_target')) as kolumny_celu;
