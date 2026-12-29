-- 0012: półka z książkami i koło życia (wersja 0.16.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.16.0. Wymaga migracji 0011.
-- Można uruchomić ponownie bez szkody.

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  author text check (char_length(author) <= 160),
  status text not null default 'want' check (status in ('want','reading','done','dropped')),
  format text check (format in ('paper','ebook','audio')),
  pages_total smallint check (pages_total between 1 and 9999),
  pages_read smallint check (pages_read between 0 and 9999),
  started_on date,
  finished_on date,
  rating smallint check (rating between 1 and 5),
  color text check (char_length(color) <= 20),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists books_stan on public.books (user_id, status, finished_on);

-- Koło życia zapisywane jako przegląd rodzaju 'wheel' (wyniki w answers).
alter table public.reviews drop constraint if exists reviews_kind_check;
alter table public.reviews add constraint reviews_kind_check check (kind in ('week','quarter','wheel'));

-- Cel czytelniczy: postęp = przeczytane książki w roku celu / metric_target.
alter table public.goals drop constraint if exists goals_progress_mode_check;
alter table public.goals add constraint goals_progress_mode_check check (progress_mode in ('milestones','habits','manual','health','books'));
alter table public.goals drop constraint if exists goals_metric_target_check;
alter table public.goals add constraint goals_metric_target_check check (metric_target between 0 and 999);

do $$
declare t text;
begin
  foreach t in array array['books'] loop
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

-- Kontrola. Oczekiwany wynik: tabela_ksiazek = 1, bez_rls = 0, kolo = 1.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'books') as tabela_ksiazek,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'books' and not c.relrowsecurity) as bez_rls,
  (select count(*) from pg_constraint where conname = 'reviews_kind_check' and pg_get_constraintdef(oid) like '%wheel%') as kolo;
