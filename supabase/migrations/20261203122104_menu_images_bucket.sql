insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 2097152, array['image/webp','image/jpeg','image/png']);

-- Files live under <tenant id>/...; only that shop's users can change them. Public URLs serve reads.
create policy "shop uploads menu images" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select private.tenant_id())::text);
create policy "shop updates menu images" on storage.objects for update to authenticated
  using (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select private.tenant_id())::text);
create policy "shop deletes menu images" on storage.objects for delete to authenticated
  using (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select private.tenant_id())::text);
