-- STARFORGE · Planet coordinate repair V9
-- Fixes the homeworld creation function after V3 changed system_no and
-- position_no from generated columns to ordinary NOT NULL columns.
-- Existing planets and coordinates are preserved.
-- Run once in the Supabase SQL Editor as project owner.

create or replace function public.get_or_create_my_planet()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text;
  v_planet public.galaxy_planets%rowtype;
  v_galaxy integer;
  v_system integer;
  v_position integer;
  v_attempt integer := 0;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  -- Always return the existing homeworld if this commander already has one.
  select *
    into v_planet
    from public.galaxy_planets
   where owner_id = v_user
     and is_homeworld = true
   order by id
   limit 1;

  if not found then
    select commander_name
      into v_name
      from public.commander_profiles
     where user_id = v_user;

    -- V3 made coordinates ordinary NOT NULL columns, so both values
    -- must be supplied explicitly when creating a new planet.
    loop
      v_attempt := v_attempt + 1;
      if v_attempt > 30000 then
        raise exception 'Kein freier Planetenplatz gefunden.';
      end if;

      v_galaxy := 1;
      v_system := floor(random() * 1000)::integer + 1;
      v_position := floor(random() * 15)::integer + 1;

      insert into public.galaxy_planets
        (owner_id, commander_name, galaxy_no, system_no, position_no, is_homeworld)
      values
        (v_user, coalesce(nullif(v_name, ''), 'Kommandant'),
         v_galaxy, v_system, v_position, true)
      on conflict do nothing
      returning * into v_planet;

      if found then
        exit;
      end if;

      -- A coordinate may have been taken by another commander concurrently.
      -- Check whether a simultaneous login already created this homeworld.
      select *
        into v_planet
        from public.galaxy_planets
       where owner_id = v_user
         and is_homeworld = true
       order by id
       limit 1;

      if found then
        exit;
      end if;
    end loop;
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

comment on function public.get_or_create_my_planet() is
'Returns or creates the authenticated commander homeworld with an available random coordinate, preserving the existing planet and multi-planet ownership model.';
