-- Menu Pulse / MorselMark Supabase schema
-- Run this file once in the Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.restaurant_menus (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  slug text not null unique,
  name text not null,
  cuisine text,
  address text,
  contact_email text,
  tagline text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references public.restaurant_menus(id) on delete cascade,
  name text not null,
  price text not null,
  photo_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_feedback (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references public.restaurant_menus(id) on delete cascade,
  customer_name text,
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists menu_items_menu_order_idx on public.menu_items(menu_id, sort_order);
create index if not exists menu_feedback_menu_created_idx on public.menu_feedback(menu_id, created_at desc);

alter table public.restaurant_menus enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_feedback enable row level security;

grant select on public.restaurant_menus, public.menu_items to anon, authenticated;
grant insert, update, delete on public.restaurant_menus, public.menu_items to authenticated;
grant insert on public.menu_feedback to anon, authenticated;
grant select on public.menu_feedback to authenticated;

drop policy if exists "Public menus and owners can read menus" on public.restaurant_menus;
create policy "Public menus and owners can read menus"
  on public.restaurant_menus for select to anon, authenticated
  using (is_public or owner_id = (select auth.uid()));

drop policy if exists "Owners create their own menu" on public.restaurant_menus;
create policy "Owners create their own menu"
  on public.restaurant_menus for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners update their own menu" on public.restaurant_menus;
create policy "Owners update their own menu"
  on public.restaurant_menus for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners delete their own menu" on public.restaurant_menus;
create policy "Owners delete their own menu"
  on public.restaurant_menus for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Public menus and owners can read dishes" on public.menu_items;
create policy "Public menus and owners can read dishes"
  on public.menu_items for select to anon, authenticated
  using (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and (m.is_public or m.owner_id = (select auth.uid()))
  ));

drop policy if exists "Owners add dishes to their menus" on public.menu_items;
create policy "Owners add dishes to their menus"
  on public.menu_items for insert to authenticated
  with check (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and m.owner_id = (select auth.uid())
  ));

drop policy if exists "Owners update dishes on their menus" on public.menu_items;
create policy "Owners update dishes on their menus"
  on public.menu_items for update to authenticated
  using (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and m.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and m.owner_id = (select auth.uid())
  ));

drop policy if exists "Owners delete dishes from their menus" on public.menu_items;
create policy "Owners delete dishes from their menus"
  on public.menu_items for delete to authenticated
  using (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and m.owner_id = (select auth.uid())
  ));

drop policy if exists "Guests send feedback to public menus" on public.menu_feedback;
create policy "Guests send feedback to public menus"
  on public.menu_feedback for insert to anon, authenticated
  with check (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and m.is_public
  ));

drop policy if exists "Owners read feedback for their menus" on public.menu_feedback;
create policy "Owners read feedback for their menus"
  on public.menu_feedback for select to authenticated
  using (exists (
    select 1 from public.restaurant_menus m
    where m.id = menu_id and m.owner_id = (select auth.uid())
  ));

-- Public downloads let guests see dish photos; uploads are restricted to each owner's folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-photos', 'menu-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "Owners upload dish photos to their folder" on storage.objects;
create policy "Owners upload dish photos to their folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Owners read their dish photos" on storage.objects;
create policy "Owners read their dish photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'menu-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Owners delete their dish photos" on storage.objects;
create policy "Owners delete their dish photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'menu-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));
