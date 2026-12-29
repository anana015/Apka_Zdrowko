-- 0013: tablica marzeń (opisy kafelków), ocena „Czy pomogło?” przy przyjęciu leku, znak „<” / „>” przy wyniku badania (wersja 0.17.0).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem plików 0.17.0. Wymaga migracji 0012.
-- Potem uruchom 0014_storage_tablica.sql (miejsce na zdjęcia). Obie można uruchomić ponownie bez szkody.

create table if not exists public.vision_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('image','quote','word')),
  title text check (char_length(title) <= 120),
  body text check (char_length(body) <= 400),
  author text check (char_length(author) <= 120),
  storage_path text check (char_length(storage_path) <= 200),
  area text check (area in ('zdrowie','praca','relacje','finanse','rozwoj','dom','inne')),
  goal_id uuid,
  color text check (char_length(color) <= 20),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id)
);

-- „Czy pomogło?” przy każdym przyjęciu (specyfikacja 4.2): tak / częściowo / nie.
alter table public.medication_intakes add column if not exists helped text check (helped in ('yes','partial','no'));
-- Wynik poniżej / powyżej progu oznaczalności, np. „<0,1”.
alter table public.lab_results add column if not exists comparator text check (comparator in ('<','>','≤','≥'));

do $$
declare t text;
begin
  foreach t in array array['vision_items'] loop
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

-- Kontrola. Oczekiwany wynik: tablica = 1, bez_rls = 0, nowe_kolumny = 2.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'vision_items') as tablica,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'vision_items' and not c.relrowsecurity) as bez_rls,
  (select count(*) from information_schema.columns where table_schema = 'public'
     and ((table_name = 'medication_intakes' and column_name = 'helped') or (table_name = 'lab_results' and column_name = 'comparator'))) as nowe_kolumny;
