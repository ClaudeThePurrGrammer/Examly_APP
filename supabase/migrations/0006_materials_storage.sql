-- Private bucket for study files too big for the AI backend's request body (> ~3 MB).
-- The app uploads here; the backend downloads with the service role, turns the file into
-- Markdown, and deletes it. Nothing stays in Storage after the conversion, so this is a
-- transit bucket, not an archive.
--
-- Every object lives under "<user id>/", and the policies only let a user touch that folder.
-- No UPDATE policy on purpose: a file is uploaded once and never edited.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials',
  'materials',
  false,
  12582912, -- 12 MB: what the backend can hand to Gemini inline
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/heic',
    'image/heif'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "materials: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "materials: read own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "materials: delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
