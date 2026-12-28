-- =========================================================
-- CHRIST GLOBAL MISSIONS — STORAGE
-- Run after policies.sql. Idempotent.
--
-- Buckets
--   site-media : website/gallery/sermon/event/blog images (public read, 5 MB, images only)
--   documents  : downloadable resources, PDFs, notes      (public read, 25 MB)
-- Only signed-in STAFF can upload, replace or delete files.
-- =========================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-media', 'site-media', true, 5242880,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents', 'documents', true, 26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'audio/mpeg','audio/mp4',
    'image/jpeg','image/png','image/webp'
  ]
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone may read (needed for public image / download links)
drop policy if exists "cgm_media_public_read" on storage.objects;
create policy "cgm_media_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('site-media', 'documents'));

-- Only staff may upload / replace / delete
drop policy if exists "cgm_media_staff_insert" on storage.objects;
create policy "cgm_media_staff_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('site-media', 'documents') and public.is_staff(auth.uid()));

drop policy if exists "cgm_media_staff_update" on storage.objects;
create policy "cgm_media_staff_update" on storage.objects
  for update to authenticated
  using (bucket_id in ('site-media', 'documents') and public.is_staff(auth.uid()))
  with check (bucket_id in ('site-media', 'documents') and public.is_staff(auth.uid()));

drop policy if exists "cgm_media_staff_delete" on storage.objects;
create policy "cgm_media_staff_delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('site-media', 'documents') and public.is_staff(auth.uid()));
