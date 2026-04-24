
alter function public.set_updated_at() set search_path = public;

drop policy if exists "avatars public read" on storage.objects;
drop policy if exists "loc-img public read" on storage.objects;
-- Public buckets: files still accessible by full URL, but listing requires auth + ownership/admin
create policy "avatars list owner" on storage.objects for select using (
  bucket_id='avatars' and (auth.uid()::text = (storage.foldername(name))[1] or public.has_role(auth.uid(),'admin'))
);
create policy "loc-img list admin" on storage.objects for select using (
  bucket_id='location-images' and public.has_role(auth.uid(),'admin')
);
