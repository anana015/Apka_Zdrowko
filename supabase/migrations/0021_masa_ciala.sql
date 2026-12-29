-- 0021: Masa ciała (wersja 0.27.0): pomiar wagi co jakiś czas (jeden na dzień) do wykresu zmian.
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.27.0. Można uruchomić ponownie bez szkody.
-- Płeć, rok urodzenia i wzrost trafiają do istniejącej kolumny profiles.preferences (migracja 0018), bez zmian w bazie.

create table if not exists public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,1) not null check (weight_kg between 20 and 350),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, measured_on)
);
create index if not exists weight_entries_dzien on public.weight_entries (user_id, measured_on desc);

do $$
declare t text := 'weight_entries';
begin
  execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
  execute format('create trigger %I before update on public.%I for each row execute function public.ustaw_updated_at()', t || '_updated_at', t);
  execute format('alter table public.%I enable row level security', t);
  execute format('alter table public.%I force row level security', t);
  execute format('drop policy if exists wlasne_wiersze on public.%I', t);
  execute format($p$create policy wlasne_wiersze on public.%I for all to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
  execute format('revoke all on public.%I from anon', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated', t);
end $$;

-- Kontrola. Oczekiwany wynik: tabela = 1, bez_rls = 0.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'weight_entries') as tabela,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'weight_entries' and not c.relrowsecurity) as bez_rls;
