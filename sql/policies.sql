-- =========================================================
-- CHRIST GLOBAL MISSIONS — ROW LEVEL SECURITY
-- Run after schema.sql. Idempotent (policies are dropped + recreated by name).
--
-- Model:
--   1. Public content   → anyone reads PUBLISHED rows; staff read/write everything.
--   2. Form submissions → anyone can INSERT (with size limits); only staff can read.
--   3. Roles/profiles   → users see their own; super_admin manages everyone.
--
-- All policies are prefixed "cgm_". On an existing database that already has
-- similar policies, they simply overlap (permissive policies are OR-ed), so this
-- is safe to run. Old duplicates can be dropped later if you want a tidy list.
-- =========================================================

-- ---------------------------------------------------------
-- 1. PUBLIC CONTENT (published flag)
-- ---------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['sermons','events','ministries','gallery','blog_posts','resources','announcements']
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists "cgm_public_read" on public.%I', t);
    execute format($p$create policy "cgm_public_read" on public.%I
      for select to anon, authenticated
      using (published = true or public.is_staff(auth.uid()))$p$, t);

    execute format('drop policy if exists "cgm_staff_write" on public.%I', t);
    execute format($p$create policy "cgm_staff_write" on public.%I
      for all to authenticated
      using (public.is_staff(auth.uid()))
      with check (public.is_staff(auth.uid()))$p$, t);
  end loop;
end $$;

-- Testimonials use `approved` instead of `published`
alter table public.testimonials enable row level security;
drop policy if exists "cgm_public_read" on public.testimonials;
create policy "cgm_public_read" on public.testimonials
  for select to anon, authenticated
  using (approved = true or public.is_staff(auth.uid()));
drop policy if exists "cgm_staff_write" on public.testimonials;
create policy "cgm_staff_write" on public.testimonials
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));

-- Editable website images: world-readable, staff-writable
alter table public.site_images enable row level security;
drop policy if exists "cgm_public_read" on public.site_images;
create policy "cgm_public_read" on public.site_images
  for select to anon, authenticated using (true);
drop policy if exists "cgm_staff_write" on public.site_images;
create policy "cgm_staff_write" on public.site_images
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));

-- ---------------------------------------------------------
-- 2. FORM SUBMISSIONS (public insert, staff-only read/manage)
-- The WITH CHECK clauses enforce the same limits as the website forms,
-- so the database stays safe even if someone calls the API directly.
-- ---------------------------------------------------------
alter table public.contact_messages enable row level security;
drop policy if exists "cgm_public_insert" on public.contact_messages;
create policy "cgm_public_insert" on public.contact_messages
  for insert to anon, authenticated
  with check (
    char_length(trim(fullname)) between 2 and 120
    and char_length(email) between 5 and 200 and position('@' in email) > 1
    and char_length(trim(subject)) between 2 and 160
    and char_length(trim(message)) between 5 and 3000
    and coalesce(char_length(phone), 0) <= 40
  );
drop policy if exists "cgm_staff_manage" on public.contact_messages;
create policy "cgm_staff_manage" on public.contact_messages
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.prayer_requests enable row level security;
drop policy if exists "cgm_public_insert" on public.prayer_requests;
create policy "cgm_public_insert" on public.prayer_requests
  for insert to anon, authenticated
  with check (
    char_length(trim(fullname)) between 2 and 120
    and char_length(trim(request)) between 5 and 3000
    and coalesce(char_length(email), 0) <= 200
    and coalesce(char_length(phone), 0) <= 40
  );
drop policy if exists "cgm_staff_manage" on public.prayer_requests;
create policy "cgm_staff_manage" on public.prayer_requests
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.newsletter_subscribers enable row level security;
drop policy if exists "cgm_public_insert" on public.newsletter_subscribers;
create policy "cgm_public_insert" on public.newsletter_subscribers
  for insert to anon, authenticated
  with check (
    char_length(email) between 5 and 200 and position('@' in email) > 1
    and coalesce(char_length(fullname), 0) <= 120
  );
drop policy if exists "cgm_staff_manage" on public.newsletter_subscribers;
create policy "cgm_staff_manage" on public.newsletter_subscribers
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.donations enable row level security;
drop policy if exists "cgm_public_insert" on public.donations;
create policy "cgm_public_insert" on public.donations
  for insert to anon, authenticated
  with check (
    char_length(trim(donor_name)) between 2 and 120
    and amount > 0 and amount <= 100000000
    and char_length(trim(purpose)) between 2 and 80
    and char_length(currency) <= 8
    and coalesce(char_length(email), 0) <= 200
    and coalesce(char_length(phone), 0) <= 40
    and coalesce(char_length(message), 0) <= 1000
  );
drop policy if exists "cgm_staff_manage" on public.donations;
create policy "cgm_staff_manage" on public.donations
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.volunteers enable row level security;
drop policy if exists "cgm_public_insert" on public.volunteers;
create policy "cgm_public_insert" on public.volunteers
  for insert to anon, authenticated
  with check (
    char_length(trim(fullname)) between 2 and 120
    and char_length(email) between 5 and 200 and position('@' in email) > 1
    and char_length(trim(area)) between 2 and 80
    and coalesce(char_length(phone), 0) <= 40
    and coalesce(char_length(message), 0) <= 1000
  );
drop policy if exists "cgm_staff_manage" on public.volunteers;
create policy "cgm_staff_manage" on public.volunteers
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.event_registrations enable row level security;
drop policy if exists "cgm_public_insert" on public.event_registrations;
create policy "cgm_public_insert" on public.event_registrations
  for insert to anon, authenticated
  with check (
    char_length(trim(fullname)) between 2 and 120
    and char_length(email) between 5 and 200 and position('@' in email) > 1
    and guests between 0 and 50
    and coalesce(char_length(phone), 0) <= 40
    and coalesce(char_length(notes), 0) <= 1000
  );
drop policy if exists "cgm_staff_manage" on public.event_registrations;
create policy "cgm_staff_manage" on public.event_registrations
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

-- ---------------------------------------------------------
-- 3. ROLES & PROFILES
-- ---------------------------------------------------------
alter table public.user_roles enable row level security;
drop policy if exists "cgm_roles_read" on public.user_roles;
create policy "cgm_roles_read" on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'super_admin'));
drop policy if exists "cgm_roles_manage" on public.user_roles;
create policy "cgm_roles_manage" on public.user_roles
  for all to authenticated
  using (public.has_role(auth.uid(), 'super_admin'))
  with check (public.has_role(auth.uid(), 'super_admin'));

alter table public.profiles enable row level security;
drop policy if exists "cgm_profiles_read" on public.profiles;
create policy "cgm_profiles_read" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'super_admin'));
drop policy if exists "cgm_profiles_insert_own" on public.profiles;
create policy "cgm_profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "cgm_profiles_update_own" on public.profiles;
create policy "cgm_profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
