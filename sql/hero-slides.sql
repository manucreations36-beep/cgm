-- Hero slides: several images per banner slot. Run in the Supabase SQL editor after schema.sql and policies.sql.
create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  slot text not null check (slot ~ '^[a-z_]+_hero$'),
  image_url text not null check (length(image_url) between 1 and 2000),
  created_at timestamptz not null default now(),
  unique (slot, image_url)
);

-- At most 6 slides per banner, enforced by the database (the lock stops two uploads racing past the limit).
create or replace function public.limit_hero_slides() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('hero_slides:' || new.slot));
  if (select count(*) from public.hero_slides where slot = new.slot and id <> new.id) >= 6 then
    raise exception 'A banner can have at most 6 slides';
  end if;
  return new;
end $$;
drop trigger if exists hero_slides_limit on public.hero_slides;
create trigger hero_slides_limit before insert or update of slot on public.hero_slides
  for each row execute function public.limit_hero_slides();

alter table public.hero_slides enable row level security;
grant select on public.hero_slides to anon, authenticated;
grant insert, update, delete on public.hero_slides to authenticated;
drop policy if exists "cgm_public_read" on public.hero_slides;
create policy "cgm_public_read" on public.hero_slides for select to anon, authenticated using (true);
drop policy if exists "cgm_staff_write" on public.hero_slides;
create policy "cgm_staff_write" on public.hero_slides for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
