-- Review and apply only to the intended Gallaspy environment.
-- No client storage policies: access is mediated by authorized server routes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallaspy-news', 'gallaspy-news', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
