-- PROJECT GALAXY · Galaxy directory v2
-- Additive migration. Keeps existing planets, accounts and saves intact.
-- Run once in Supabase SQL Editor.

alter table public.galaxy_planets
  add column if not exists has_moon boolean not null default false;

create or replace function public.get_galaxy_directory()
returns table (
  commander_name text,
  planet_name text,
  galaxy_no integer,
  system_no integer,
  position_no integer,
  has_moon boolean,
  is_you boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.commander_name,
    p.planet_name,
    p.galaxy_no,
    p.system_no,
    p.position_no,
    p.has_moon,
    (p.owner_id = auth.uid()) as is_you
  from public.galaxy_planets p
  order by p.galaxy_no, p.system_no, p.position_no;
$$;

revoke all on function public.get_galaxy_directory() from public, anon;
grant execute on function public.get_galaxy_directory() to authenticated;

comment on function public.get_galaxy_directory() is
'Returns public planet directory fields only for the authenticated galaxy view; never exposes resources, fleets, email addresses, or save data.';
