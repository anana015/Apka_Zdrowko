-- 0017: historia czytania książki (wersja 0.20.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.20.0. Wymaga migracji 0012.
-- history = lista okresów czytania [{"od": "2026-01-02", "do": "2026-02-01"}, {"od": "2026-03-03"}]:
-- zaczęta, przerwana (odłożona), wznowiona… Okres bez „do” trwa. Można uruchomić ponownie bez szkody.

alter table public.books add column if not exists history jsonb not null default '[]'::jsonb;
alter table public.books drop constraint if exists books_history_check;
alter table public.books add constraint books_history_check
  check (jsonb_typeof(history) = 'array' and jsonb_array_length(history) <= 200 and pg_column_size(history) <= 20000);

-- Kontrola. Oczekiwany wynik: kolumna_history = 1.
select count(*) as kolumna_history from information_schema.columns
 where table_schema = 'public' and table_name = 'books' and column_name = 'history';
