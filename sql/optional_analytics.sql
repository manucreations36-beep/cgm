-- =========================================================
-- OPTIONAL: first-party page-view analytics
-- Only needed if you set CONFIG.features.analytics = true in js/config.js.
-- Stores path + referrer only (no cookies, no personal data).
-- =========================================================
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  path text not null,
  referrer text,
  viewed_at timestamptz not null default now()
);
create index if not exists idx_page_views_viewed_at on public.page_views (viewed_at desc);

alter table public.page_views enable row level security;
drop policy if exists "cgm_log_view" on public.page_views;
create policy "cgm_log_view" on public.page_views
  for insert to anon, authenticated
  with check (char_length(path) between 1 and 300 and coalesce(char_length(referrer), 0) <= 500);
drop policy if exists "cgm_staff_read_views" on public.page_views;
create policy "cgm_staff_read_views" on public.page_views
  for select to authenticated using (public.is_staff(auth.uid()));

create or replace view public.page_views_daily with (security_invoker = true) as
  select date_trunc('day', viewed_at)::date as day, count(*)::int as views
  from public.page_views
  where viewed_at > now() - interval '30 days'
  group by 1 order by 1;

create or replace view public.page_views_top_pages with (security_invoker = true) as
  select path, count(*)::int as views
  from public.page_views
  where viewed_at > now() - interval '30 days'
  group by 1 order by 2 desc limit 10;
