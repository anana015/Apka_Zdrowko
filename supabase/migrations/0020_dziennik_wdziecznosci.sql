-- 0020: Dziennik wdzięczności (wersja 0.25.0): do 3 rzeczy dziennie.
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.25.0. Można uruchomić ponownie bez szkody.

create table if not exists public.gratitude_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  entry_date date not null,
  items text[] not null default '{}',
  prompt text check (char_length(prompt) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date),
  check (cardinality(items) <= 3 and char_length(array_to_string(items, '')) <= 900)
);
create index if not exists gratitude_entries_dzien on public.gratitude_entries (user_id, entry_date desc);

do $$
declare t text := 'gratitude_entries';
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
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'gratitude_entries') as tabela,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'gratitude_entries' and not c.relrowsecurity) as bez_rls;
