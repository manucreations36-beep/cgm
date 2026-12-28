-- =========================================================
-- CHRIST GLOBAL MISSIONS — MEMBERS AREA (new schema)
--
-- Run AFTER schema.sql, policies.sql and storage.sql. Idempotent (safe to re-run).
--
-- Adds:
--   members          one row per church member who signed up (status: pending → approved)
--   member_activity  one row per member per day they opened the members area
--   member_posts     confidential updates visible ONLY to approved members
--   member-files     PRIVATE storage bucket for attachments on those updates
--
-- Who can do what
--   • Anyone may create a member account (it starts as "pending").
--   • A leader (Super admin or Pastor) approves the person. Only APPROVED members can read updates.
--   • Every staff role can see member COUNTS (how many are active). Only Super admins and Pastors
--     can see the member list with names / phone numbers, and post confidential updates.
--   • A member can see and edit only their own name/phone, and can delete their own account.
-- =========================================================

-- ---------------------------------------------------------
-- Tables
-- ---------------------------------------------------------
create table if not exists public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  fullname text not null default '',
  email text,
  phone text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  privacy_accepted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_members_status on public.members (status);
create index if not exists idx_members_last_seen on public.members (last_seen_at desc);

create table if not exists public.member_activity (
  member_id uuid not null references public.members(id) on delete cascade,
  day date not null default current_date,
  primary key (member_id, day)
);
create index if not exists idx_member_activity_day on public.member_activity (day);

create table if not exists public.member_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null default 'Update',
  pinned boolean not null default false,
  published boolean not null default false,
  attachment_path text,
  attachment_name text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_member_posts_created on public.member_posts (created_at desc);

-- ---------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------
create or replace function public.is_member(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where id = _user_id and status = 'approved');
$$;

-- Leaders who may see the member list and send confidential updates
create or replace function public.can_manage_members(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_user_id, 'super_admin') or public.has_role(_user_id, 'pastor');
$$;

-- ---------------------------------------------------------
-- Sign-up: a visitor who registers through the members page (metadata member=true)
-- automatically gets a PENDING member record. The status can never come from the browser.
-- ---------------------------------------------------------
create or replace function public.cgm_create_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'member', '') = 'true' then
    insert into public.members (id, fullname, email, phone, privacy_accepted_at)
    values (
      new.id,
      left(coalesce(new.raw_user_meta_data ->> 'fullname', ''), 120),
      new.email,
      nullif(left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 40), ''),
      case when new.raw_user_meta_data ->> 'privacy_accepted' = 'true' then now() end
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists zz_cgm_create_member on auth.users;
create trigger zz_cgm_create_member after insert on auth.users
  for each row execute function public.cgm_create_member();

-- A signed-in person who has no member record (e.g. a staff account) can ask to join.
create or replace function public.join_as_member(p_fullname text, p_phone text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.members (id, fullname, email, phone, privacy_accepted_at)
  values (auth.uid(), left(coalesce(p_fullname, ''), 120), v_email, nullif(left(coalesce(p_phone, ''), 40), ''), now())
  on conflict (id) do nothing;
end;
$$;

-- ---------------------------------------------------------
-- Members may only change their own name and phone. Everything that decides
-- access (status, approval, activity, email, consent) is protected here, so a
-- member can never approve themselves.
-- ---------------------------------------------------------
create or replace function public.cgm_member_guard()
returns trigger language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    if public.can_manage_members(auth.uid()) then
      if new.status = 'approved' and old.status <> 'approved' then
        new.approved_at := now();
        new.approved_by := auth.uid();
      end if;
    else
      new.id := old.id;
      new.status := old.status;
      new.email := old.email;
      new.approved_at := old.approved_at;
      new.approved_by := old.approved_by;
      new.last_seen_at := old.last_seen_at;
      new.privacy_accepted_at := old.privacy_accepted_at;
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists cgm_member_guard on public.members;
create trigger cgm_member_guard before update on public.members
  for each row execute function public.cgm_member_guard();

-- ---------------------------------------------------------
-- Activity: called when an approved member opens the members area.
-- Records one row per day and the last-seen time. Nothing about what they read.
-- ---------------------------------------------------------
create or replace function public.record_member_activity()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_member(auth.uid()) then return; end if;
  insert into public.member_activity (member_id, day) values (auth.uid(), current_date) on conflict do nothing;
  update public.members set last_seen_at = now() where id = auth.uid();
end;
$$;

-- Aggregate numbers only (no names). Any staff role may call it.
create or replace function public.member_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if not public.is_staff(auth.uid()) then raise exception 'not allowed'; end if;
  select jsonb_build_object(
    'total', count(*),
    'approved', count(*) filter (where status = 'approved'),
    'pending', count(*) filter (where status = 'pending'),
    'suspended', count(*) filter (where status = 'suspended'),
    'active_7d', count(*) filter (where status = 'approved' and last_seen_at >= now() - interval '7 days'),
    'active_30d', count(*) filter (where status = 'approved' and last_seen_at >= now() - interval '30 days'),
    'new_30d', count(*) filter (where created_at >= now() - interval '30 days')
  ) into result from public.members;
  result := result || jsonb_build_object('daily', (
    select coalesce(jsonb_agg(jsonb_build_object('day', day, 'members', n) order by day), '[]'::jsonb)
    from (select day, count(*)::int as n from public.member_activity where day >= current_date - 29 group by day) d
  ));
  return result;
end;
$$;

-- "Delete my account": removes the sign-in, profile, membership and activity (all cascade).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- Only signed-in users may call these (not anonymous visitors)
revoke all on function public.record_member_activity() from public, anon;
revoke all on function public.member_counts() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
revoke all on function public.join_as_member(text, text) from public, anon;
grant execute on function public.record_member_activity() to authenticated;
grant execute on function public.member_counts() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.join_as_member(text, text) to authenticated;

-- ---------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------
alter table public.members enable row level security;
alter table public.member_activity enable row level security;
alter table public.member_posts enable row level security;

drop policy if exists "cgm_members_read" on public.members;
create policy "cgm_members_read" on public.members for select to authenticated
  using (id = auth.uid() or public.can_manage_members(auth.uid()));
drop policy if exists "cgm_members_update" on public.members;
create policy "cgm_members_update" on public.members for update to authenticated
  using (id = auth.uid() or public.can_manage_members(auth.uid()))
  with check (id = auth.uid() or public.can_manage_members(auth.uid()));
drop policy if exists "cgm_members_delete" on public.members;
create policy "cgm_members_delete" on public.members for delete to authenticated
  using (id = auth.uid() or public.can_manage_members(auth.uid()));
-- (no INSERT policy: records are created only by the sign-up trigger / join_as_member)

drop policy if exists "cgm_activity_read" on public.member_activity;
create policy "cgm_activity_read" on public.member_activity for select to authenticated
  using (public.can_manage_members(auth.uid()));
-- (no write policies: rows are created only by record_member_activity())

drop policy if exists "cgm_member_posts_read" on public.member_posts;
create policy "cgm_member_posts_read" on public.member_posts for select to authenticated
  using ((published = true and public.is_member(auth.uid())) or public.can_manage_members(auth.uid()));
drop policy if exists "cgm_member_posts_write" on public.member_posts;
create policy "cgm_member_posts_write" on public.member_posts for all to authenticated
  using (public.can_manage_members(auth.uid())) with check (public.can_manage_members(auth.uid()));

-- ---------------------------------------------------------
-- Private storage for attachments (NOT public: only approved members and leaders can open files)
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-files', 'member-files', false, 26214400, array[
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg', 'image/png', 'image/webp'
])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "cgm_memberfiles_read" on storage.objects;
create policy "cgm_memberfiles_read" on storage.objects for select to authenticated
  using (bucket_id = 'member-files' and (public.is_member(auth.uid()) or public.can_manage_members(auth.uid())));
drop policy if exists "cgm_memberfiles_insert" on storage.objects;
create policy "cgm_memberfiles_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-files' and public.can_manage_members(auth.uid()));
drop policy if exists "cgm_memberfiles_update" on storage.objects;
create policy "cgm_memberfiles_update" on storage.objects for update to authenticated
  using (bucket_id = 'member-files' and public.can_manage_members(auth.uid()))
  with check (bucket_id = 'member-files' and public.can_manage_members(auth.uid()));
drop policy if exists "cgm_memberfiles_delete" on storage.objects;
create policy "cgm_memberfiles_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'member-files' and public.can_manage_members(auth.uid()));
