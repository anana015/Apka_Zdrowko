-- 0018: wybór „Co śledzę” zapisany na koncie (wersja 0.21.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.21.0. Można uruchomić ponownie bez szkody.
-- preferences = { dzialy: {zdrowie, nawyki, …: true/false}, zdrowie: {sen, samopoczucie, …}, zmieniono, ankieta, samouczek }.
-- Dostęp jak do reszty profilu: tylko właścicielka konta (polityki RLS tabeli profiles bez zmian).

alter table public.profiles add column if not exists preferences jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_preferences_check;
alter table public.profiles add constraint profiles_preferences_check
  check (jsonb_typeof(preferences) = 'object' and pg_column_size(preferences) <= 8000);

-- Kontrola. Oczekiwany wynik: kolumna_preferences = 1.
select count(*) as kolumna_preferences from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name = 'preferences';
