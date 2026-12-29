-- 0019: seria, tom i gatunek książki, cytaty z książek, „dziś odpuszczam” przy nawyku (wersja 0.22.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.22.0. Wymaga migracji 0012 i 0017.
-- Można uruchomić ponownie bez szkody.

-- Książki: seria, numer tomu (np. 2 albo 2.5), gatunek.
alter table public.books add column if not exists series text;
alter table public.books add column if not exists series_no numeric(5,1);
alter table public.books add column if not exists genre text;
alter table public.books drop constraint if exists books_series_check;
alter table public.books add constraint books_series_check check (char_length(series) <= 160);
alter table public.books drop constraint if exists books_series_no_check;
alter table public.books add constraint books_series_no_check check (series_no > 0 and series_no < 1000);
alter table public.books drop constraint if exists books_genre_check;
alter table public.books add constraint books_genre_check check (char_length(genre) <= 60);
-- Para (id, user_id) dla klucza obcego cytatów (cytat zawsze należy do książki tej samej osoby).
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'books_id_user_id_key') then
    alter table public.books add constraint books_id_user_id_key unique (id, user_id);
  end if;
end $$;

-- Cytaty: tekst, strona, komentarz. Usunięcie książki usuwa jej cytaty.
create table if not exists public.book_quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null,
  body text not null check (char_length(body) between 1 and 3000),
  page smallint check (page between 1 and 9999),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);
create index if not exists book_quotes_ksiazka on public.book_quotes (user_id, book_id);

-- Nawyki: „dziś odpuszczam” (raz w tygodniu, nie przerywa serii). Wpis z skipped = true ma wartość 0.
alter table public.habit_logs add column if not exists skipped boolean not null default false;
alter table public.habit_logs drop constraint if exists habit_logs_value_check;
alter table public.habit_logs drop constraint if exists habit_logs_wartosc_check;
alter table public.habit_logs add constraint habit_logs_wartosc_check
  check ((skipped and value = 0) or (not skipped and value > 0 and value <= 1000));

do $$
declare t text;
begin
  foreach t in array array['book_quotes'] loop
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

-- Kontrola. Oczekiwany wynik: kolumny_ksiazek = 3, tabela_cytatow = 1, bez_rls = 0, odpuszczenie = 1.
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'books' and column_name in ('series','series_no','genre')) as kolumny_ksiazek,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'book_quotes') as tabela_cytatow,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'book_quotes' and not c.relrowsecurity) as bez_rls,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'habit_logs' and column_name = 'skipped') as odpuszczenie;
