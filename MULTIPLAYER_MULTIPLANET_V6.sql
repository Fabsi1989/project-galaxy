-- STARFORGE · Multi-planet foundation v6
-- Safe first step for colonization. Existing planets and game saves are preserved.
-- Run once in the Supabase SQL Editor as project owner.
--
-- This migration only prepares ownership/homeworld storage. It does NOT yet
-- enable colonization or planet switching; those require the next client/server
-- migrations so that fleets and per-planet state remain authoritative.

alter table public.galaxy_planets
  add column if not exists is_homeworld boolean not null default false;

-- Mark each existing player's current planet as their homeworld.
with first_planets as (
  select distinct on (owner_id) id
  from public.galaxy_planets
  order by owner_id, created_at, id
)
update public.galaxy_planets p
   set is_homeworld = true
  from first_planets f
 where p.id = f.id
   and not exists (
     select 1
       from public.galaxy_planets h
      where h.owner_id = p.owner_id
        and h.is_homeworld = true
   );

-- Replace the old one-planet-per-account unique constraint with a unique
-- homeworld-per-account index. Detect the constraint by definition so this
-- works even if PostgreSQL assigned a slightly different constraint name.
do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select c.conname
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public'
       and t.relname = 'galaxy_planets'
       and c.contype = 'u'
       and pg_get_constraintdef(c.oid) = 'UNIQUE (owner_id)'
  loop
    execute format('alter table public.galaxy_planets drop constraint %I', v_constraint.conname);
  end loop;
end;
$$;

create unique index if not exists galaxy_planets_one_homeworld_per_owner
  on public.galaxy_planets(owner_id)
  where is_homeworld = true;

create index if not exists galaxy_planets_owner_id_idx
  on public.galaxy_planets(owner_id);

-- Keep the existing login flow anchored to the original homeworld.
drop function if exists public.get_or_create_my_planet();

create function public.get_or_create_my_planet()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text;
  v_planet public.galaxy_planets%rowtype;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  select commander_name into v_name
    from public.commander_profiles
   where user_id = v_user;

  insert into public.galaxy_planets (owner_id, commander_name, is_homeworld)
  values (v_user, coalesce(nullif(v_name, ''), 'Kommandant'), true)
  on conflict do nothing;

  select *
    into v_planet
    from public.galaxy_planets
   where owner_id = v_user
     and is_homeworld = true
   order by id
   limit 1;

  if not found then
    raise exception 'Heimatplanet konnte nicht geladen werden.';
  end if;

  return jsonb_build_object(
    'id', v_planet.id,
    'owner_id', v_planet.owner_id,
    'commander_name', v_planet.commander_name,
    'planet_name', v_planet.planet_name,
    'galaxy_no', v_planet.galaxy_no,
    'system_no', v_planet.system_no,
    'position_no', v_planet.position_no,
    'is_homeworld', v_planet.is_homeworld,
    'metal', v_planet.metal,
    'crystal', v_planet.crystal,
    'deuterium', v_planet.deuterium,
    'buildings', v_planet.buildings,
    'ships', v_planet.ships,
    'research', v_planet.research,
    'last_resource_update', v_planet.last_resource_update,
    'created_at', v_planet.created_at,
    'updated_at', v_planet.updated_at
  );
end;
$$;

revoke all on function public.get_or_create_my_planet() from public, anon;
grant execute on function public.get_or_create_my_planet() to authenticated;

comment on column public.galaxy_planets.is_homeworld is
'Marks the account''s original homeworld; each account may have exactly one homeworld and may later own additional colonies.';
