-- 0015_storage_kopie.sql — prywatny bucket na zaszyfrowane kopie zapasowe (wersja 0.18.0).
-- Kopie są szyfrowane na urządzeniu (AES-GCM, klucz z hasła kopii przez PBKDF2), więc serwer przechowuje tylko szyfrogram.
-- Ścieżka: {user_id}/kopia-RRRRMMDD-GGMMSS.mrk. Dostęp tylko do własnego folderu.
-- Uruchamiane tylko w Supabase (schemat storage nie istnieje w PGlite), więc test schematu je pomija. Można uruchomić ponownie.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kopie', 'kopie', false, 52428800, array['application/octet-stream'])
on conflict (id) do nothing;

drop policy if exists kopie_odczyt on storage.objects;
create policy kopie_odczyt on storage.objects for select to authenticated
  using (bucket_id = 'kopie' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists kopie_zapis on storage.objects;
create policy kopie_zapis on storage.objects for insert to authenticated
  with check (bucket_id = 'kopie' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists kopie_usuwanie on storage.objects;
create policy kopie_usuwanie on storage.objects for delete to authenticated
  using (bucket_id = 'kopie' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Kontrola. Oczekiwany wynik: bucket = 1, polityki = 3.
select
  (select count(*) from storage.buckets where id = 'kopie') as bucket,
  (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'kopie_%') as polityki;
