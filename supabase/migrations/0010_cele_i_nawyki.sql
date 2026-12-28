-- 0010: cele roczne, kamienie milowe, projekty na osi czasu, nawyki i ich wpisy (wersja 0.13.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.13.0.
-- Wymaga migracji 0001–0009. Punkty XP i poziomy nie mają tabeli: aplikacja liczy je z danych.
-- Ochrona jak w pozostałych tabelach: RLS, każdy widzi tylko swoje wiersze, złożone klucze obce (id, user_id).

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year smallint not null check (year between 2000 and 2100),
  title text not null check (char_length(title) between 1 and 120),
  area text not null default 'inne' check (area in ('zdrowie','praca','relacje','finanse','rozwoj','dom','inne')),
  top boolean not null default false,
  description text check (char_length(description) <= 1000),
  status text not null default 'active' check (status in ('active','done','dropped')),
  progress_mode text not null default 'milestones' check (progress_mode in ('milestones','habits','manual')),
  progress_manual smallint check (progress_manual between 0 and 100),
  deadline date,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  due_date date,
  done_at timestamptz,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid,
  title text not null check (char_length(title) between 1 and 120),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id)
);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  icon text check (char_length(icon) <= 8),
  color text not null default 'lawenda' check (color in ('lawenda','mieta','brzoskwinia','niebo','roz','piasek')),
  frequency jsonb not null default '{"type":"daily"}',
  target numeric(6,1) not null default 1 check (target > 0 and target <= 1000),
  unit text check (char_length(unit) <= 20),
  cue text check (char_length(cue) <= 160),
  goal_id uuid,
  special text check (special in ('water')),
  active boolean not null default true,
  sort smallint not null default 0,
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id)
);

create table if not exists public.habit_logs (
  id uuid primary key,          -- stały: z identyfikatora nawyku i daty, więc dwa urządzenia piszą w ten sam wiersz
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  value numeric(6,1) not null check (value > 0 and value <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create index if not exists goals_rok on public.goals (user_id, year);
create index if not exists milestones_cel on public.milestones (user_id, goal_id);
create index if not exists projects_cel on public.projects (user_id, start_date);
create index if not exists habit_logs_dzien on public.habit_logs (user_id, log_date desc);

do $$
declare t text;
begin
  foreach t in array array['goals','milestones','projects','habits','habit_logs'] loop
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

-- Kontrola. Oczekiwany wynik: tabele = 5, bez_rls = 0.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('goals','milestones','projects','habits','habit_logs')) as tabele,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('goals','milestones','projects','habits','habit_logs') and not c.relrowsecurity) as bez_rls;
