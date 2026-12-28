-- 0009: logowanie samym hasłem — baza przestaje wymagać kodu z aplikacji (TOTP).
-- Uruchom w Supabase: SQL Editor → wklej całość → Run, PRZED wgraniem wersji 0.11.0 aplikacji.
-- Numer 0008 jest zajęty przez migrację pomiarów z paczki 0.10.0. Ta migracja działa niezależnie od tego, czy 0008 była uruchomiona.
--
-- Usuwa tylko restrykcyjne polityki MFA z migracji 0002 i 0003. Zostają: RLS i polityki „własne wiersze”
-- (każdy widzi wyłącznie swoje dane), własny folder w magazynie plików i brak dostępu dla niezalogowanych.
-- Można uruchomić ponownie bez szkody.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where (schemaname = 'public' and policyname = 'wymagane_mfa')
       or (schemaname = 'storage' and tablename = 'objects' and policyname = 'dokumenty_wymagane_mfa')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- Kontrola. Oczekiwany wynik: polityki_mfa = 0, tabele_bez_ochrony = 0.
select
  (select count(*) from pg_policies where policyname in ('wymagane_mfa', 'dokumenty_wymagane_mfa')) as polityki_mfa,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and (not c.relrowsecurity or not exists (select 1 from pg_policies x where x.schemaname = 'public' and x.tablename = c.relname))) as tabele_bez_ochrony;
