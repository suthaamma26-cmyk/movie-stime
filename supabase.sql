-- MOVIES TIME database setup
-- Run this complete script in Supabase Dashboard > SQL Editor.
-- Storage buckets: posters (public), videos (public for this starter).
-- For private/licensed content, use private video storage + signed URLs instead.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  language text not null default 'Other',
  content_type text not null default 'movie' check (content_type in ('movie','series','anime')),
  release_year integer,
  poster_path text,
  video_path text,
  video_url text,
  allow_download boolean not null default false,
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id uuid not null references public.movies(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id,movie_id)
);

alter table public.profiles enable row level security;
alter table public.movies enable row level security;
alter table public.watchlist enable row level security;

-- New signups receive a regular user profile.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id,role) values(new.id,'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Helper used by policies; role cannot be changed by normal users.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

grant usage on schema public to anon, authenticated;
grant select on public.movies to anon, authenticated;
grant insert, update, delete on public.movies to authenticated;
grant select, insert, delete on public.watchlist to authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "Public can read published movies" on public.movies;
create policy "Public can read published movies" on public.movies
for select using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert movies" on public.movies;
create policy "Admins can insert movies" on public.movies
for insert to authenticated with check (public.is_admin() and created_by = auth.uid());

drop policy if exists "Admins can update movies" on public.movies;
create policy "Admins can update movies" on public.movies
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins can delete movies" on public.movies;
create policy "Admins can delete movies" on public.movies
for delete to authenticated using (public.is_admin());

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "Users read own watchlist" on public.watchlist;
create policy "Users read own watchlist" on public.watchlist
for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users add own watchlist" on public.watchlist;
create policy "Users add own watchlist" on public.watchlist
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Users remove own watchlist" on public.watchlist;
create policy "Users remove own watchlist" on public.watchlist
for delete to authenticated using (user_id = auth.uid());

-- Create storage buckets.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('posters','posters',true,10485760,array['image/jpeg','image/png','image/webp']),
 ('videos','videos',true,104857600,array['video/mp4','video/webm','video/ogg'])
on conflict (id) do nothing;

-- Public read access for published poster/video assets.
drop policy if exists "Public read posters" on storage.objects;
create policy "Public read posters" on storage.objects
for select using (bucket_id = 'posters');

drop policy if exists "Public read videos" on storage.objects;
create policy "Public read videos" on storage.objects
for select using (bucket_id = 'videos');

-- Only admins may upload, update or delete storage files.
drop policy if exists "Admins upload movie assets" on storage.objects;
create policy "Admins upload movie assets" on storage.objects
for insert to authenticated with check (
  bucket_id in ('posters','videos') and public.is_admin()
);

drop policy if exists "Admins update movie assets" on storage.objects;
create policy "Admins update movie assets" on storage.objects
for update to authenticated using (
  bucket_id in ('posters','videos') and public.is_admin()
) with check (
  bucket_id in ('posters','videos') and public.is_admin()
);

drop policy if exists "Admins delete movie assets" on storage.objects;
create policy "Admins delete movie assets" on storage.objects
for delete to authenticated using (
  bucket_id in ('posters','videos') and public.is_admin()
);

-- IMPORTANT: After creating your own account, promote it manually.
-- Replace YOUR_USER_UUID with the UUID from Authentication > Users:
-- update public.profiles set role = 'admin' where id = 'YOUR_USER_UUID';
