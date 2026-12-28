-- =========================================================
-- CHRIST GLOBAL MISSIONS — DATABASE SCHEMA
-- Run order: schema.sql → policies.sql → storage.sql → seed.sql (optional)
--
-- This mirrors the schema of the existing CGM Supabase database, and is
-- IDEMPOTENT: it is safe to run on a brand-new project AND on the existing
-- database (every statement is "create ... if not exists" / "add column if
-- not exists", so nothing is dropped or overwritten).
-- =========================================================

-- ---------------------------------------------------------
-- Roles
-- ---------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('super_admin', 'pastor', 'editor', 'media_team');
  end if;
end $$;

-- ---------------------------------------------------------
-- profiles (one row per signed-up user)
-- ---------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  fullname text not null default '',
  email text,
  avatar text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- user_roles (who is staff, and with which role)
-- ---------------------------------------------------------
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- ---------------------------------------------------------
-- Content tables (each has a `published` flag; drafts stay private)
-- ---------------------------------------------------------
create table if not exists public.sermons (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  speaker text not null,
  date_preached date not null default current_date,
  series text,
  topic text,
  scripture text,
  youtube_url text,
  thumbnail text,
  notes_url text,
  description text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  event_date timestamptz not null,
  end_date timestamptz,
  location text,
  category text,
  image text,
  registration_link text,
  description text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ministries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  leader text,
  tagline text,
  image text,
  description text,
  mission text,
  activities text[] not null default '{}',
  sort_order integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  author text,
  category text not null default 'General',
  featured_image text,
  excerpt text,
  content text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image text not null,
  category text not null default 'General',
  published boolean not null default false,
  uploaded_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'General',
  file_url text,
  description text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  featured boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  member_name text not null,
  role text,
  image text,
  testimony text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Editable website images, keyed by slot name (e.g. 'home_hero')
create table if not exists public.site_images (
  slot text primary key,
  image_url text not null,
  alt_text text not null default '',
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- Form submissions (public can insert; only staff can read)
-- ---------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  fullname text not null,
  email text not null,
  phone text,
  subject text not null,
  message text not null,
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  fullname text not null,
  email text,
  phone text,
  request text not null,
  is_private boolean not null default false,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  fullname text,
  created_at timestamptz not null default now()
);

create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_name text not null,
  email text,
  phone text,
  amount numeric not null,
  currency text not null default 'KES',
  purpose text not null default 'Tithe',
  message text,
  payment_reference text,
  status text not null default 'pledged',
  created_at timestamptz not null default now()
);

create table if not exists public.volunteers (
  id uuid primary key default gen_random_uuid(),
  fullname text not null,
  email text not null,
  phone text,
  area text not null,
  message text,
  created_at timestamptz not null default now()
);

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete cascade,
  fullname text not null,
  email text not null,
  phone text,
  guests integer not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- Columns added defensively (no-ops if they already exist)
-- ---------------------------------------------------------
alter table public.ministries add column if not exists sort_order integer not null default 0;
alter table public.ministries add column if not exists tagline text;
alter table public.events add column if not exists category text;
alter table public.events add column if not exists end_date timestamptz;
alter table public.contact_messages add column if not exists phone text;
alter table public.contact_messages add column if not exists handled boolean not null default false;
alter table public.prayer_requests add column if not exists is_private boolean not null default false;
alter table public.donations add column if not exists currency text not null default 'KES';
alter table public.donations add column if not exists phone text;
alter table public.donations add column if not exists message text;
alter table public.event_registrations add column if not exists guests integer not null default 0;
alter table public.event_registrations add column if not exists notes text;
alter table public.testimonials add column if not exists role text;
alter table public.blog_posts add column if not exists author text;

-- ---------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------
create index if not exists idx_sermons_date on public.sermons (date_preached desc);
create index if not exists idx_events_date on public.events (event_date);
create index if not exists idx_ministries_order on public.ministries (sort_order);
create index if not exists idx_blog_created on public.blog_posts (created_at desc);
create index if not exists idx_gallery_uploaded on public.gallery (uploaded_at desc);
create index if not exists idx_user_roles_user on public.user_roles (user_id);

-- ---------------------------------------------------------
-- Role helper functions (used by every RLS policy)
-- SECURITY DEFINER so policies can check roles without recursion.
-- ---------------------------------------------------------
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  );
$$;

create or replace function public.is_staff(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id);
$$;

-- ---------------------------------------------------------
-- Auto-create a profile whenever someone signs up.
-- Named "zz_..." so that, on a database which already has its own profile
-- trigger, ours fires last and is a harmless no-op (ON CONFLICT DO NOTHING).
-- ---------------------------------------------------------
create or replace function public.cgm_create_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, fullname, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'fullname', ''), new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists zz_cgm_create_profile on auth.users;
create trigger zz_cgm_create_profile
  after insert on auth.users
  for each row execute function public.cgm_create_profile();

-- ---------------------------------------------------------
-- Giving integrity: a public visitor can only ever record a *pledge*.
-- They cannot mark a gift as paid or attach a payment reference; only staff
-- and server-side functions (webhook) can do that.
-- ---------------------------------------------------------
create or replace function public.cgm_donation_defaults()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_staff(auth.uid()) then
    new.status := 'pledged';
    new.payment_reference := null;
  end if;
  return new;
end;
$$;

drop trigger if exists cgm_donation_defaults on public.donations;
create trigger cgm_donation_defaults
  before insert on public.donations
  for each row execute function public.cgm_donation_defaults();
