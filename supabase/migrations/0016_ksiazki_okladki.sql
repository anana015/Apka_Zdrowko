-- 0016: okładka ze zdjęcia, link do Lubimyczytać i opis książki (wersja 0.19.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.19.0. Wymaga migracji 0012 i 0014.
-- Zdjęcia okładek trafiają do istniejącego prywatnego bucketu „tablica” (ścieżka {user_id}/okladka-{uuid}.jpg).
-- Można uruchomić ponownie bez szkody.

alter table public.books add column if not exists cover_path text check (char_length(cover_path) <= 200);
alter table public.books add column if not exists url text check (char_length(url) <= 500 and url ~ '^https://');
alter table public.books add column if not exists description text check (char_length(description) <= 8000);
-- Kolor grzbietu może być też kolorem odczytanym z okładki (#rrggbb).
alter table public.books drop constraint if exists books_color_check;
alter table public.books add constraint books_color_check check (char_length(color) <= 20);

-- Kontrola. Oczekiwany wynik: nowe_kolumny = 3.
select count(*) as nowe_kolumny from information_schema.columns
 where table_schema = 'public' and table_name = 'books' and column_name in ('cover_path', 'url', 'description');
