-- =========================================================
-- Make yourself the first Super Admin.
-- 1) Sign up at login.html first (so your user exists).
-- 2) Replace the email below with the one you signed up with, then run this once.
-- 3) After that, manage everyone else from Admin → Users & roles.
-- =========================================================
insert into public.user_roles (user_id, role)
select id, 'super_admin' from auth.users
where lower(email) = lower('REPLACE-WITH-YOUR-EMAIL@example.com')
on conflict do nothing;
