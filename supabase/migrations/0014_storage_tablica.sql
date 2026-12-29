-- 0014_storage_tablica.sql — prywatny bucket na zdjęcia tablicy marzeń (wersja 0.17.0). Uruchom po 0013.
-- Ścieżka: {user_id}/{uuid}.jpg. Dostęp tylko do własnego folderu; aplikacja zmniejsza zdjęcie i usuwa z niego dane EXIF (np. lokalizację).
-- Uruchamiane tylko w Supabase (schemat storage nie istnieje w PGlite), więc test schematu je pomija. Można uruchomić ponownie.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tablica', 'tablica', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists tablica_odczyt on storage.objects;
create policy tablica_odczyt on storage.objects for select to authenticated
  using (bucket_id = 'tablica' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists tablica_zapis on storage.objects;
create policy tablica_zapis on storage.objects for insert to authenticated
  with check (bucket_id = 'tablica' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists tablica_usuwanie on storage.objects;
create policy tablica_usuwanie on storage.objects for delete to authenticated
  using (bucket_id = 'tablica' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Kontrola. Oczekiwany wynik: bucket = 1, polityki = 3.
select
  (select count(*) from storage.buckets where id = 'tablica') as bucket,
  (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'tablica_%') as polityki;
