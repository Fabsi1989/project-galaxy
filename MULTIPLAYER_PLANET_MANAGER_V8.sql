-- STARFORGE · Planet management foundation V8
-- Adds a private owner-scoped planet directory and ensures legacy building sync
-- continues to target only the homeworld until per-planet switching is implemented.
-- Run once in Supabase SQL Editor as project owner.

create or replace function public.sync_my_planet_buildings(p_buildings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_planet public.galaxy_planets%rowtype;
  v_key text;
  v_value numeric;
  v_allowed text[] := array[
    'metalMine','crystalMine','deutMine','solar','fusion','robot',
    'shipyard','lab','metalStore','crystalStore','deutTank','defense'
  ];
  v_buildings jsonb := '{}'::jsonb;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  if p_buildings is null or jsonb_typeof(p_buildings) <> 'object' then
    raise exception 'Ungültige Gebäudedaten.';
  end if;

  -- Validate every submitted level and reject unknown building keys.
  for v_key in select jsonb_object_keys(p_buildings)
  loop
    if not (v_key = any(v_allowed)) then
      raise exception 'Unbekanntes Gebäude: %', v_key;
    end if;
    if jsonb_typeof(p_buildings->v_key) <> 'number' then
      raise exception 'Ungültige Gebäudestufe für %.', v_key;
    end if;
    v_value := (p_buildings->>v_key)::numeric;
    if v_value < 0 or v_value > 100 or v_value <> trunc(v_value) then
      raise exception 'Ungültige Gebäudestufe für %.', v_key;
    end if;
  end loop;

  -- Preserve production earned under the old server levels up to this moment.
  perform public.collect_my_planet_resources();

  -- Fill missing known keys with zero, then store the validated building levels.
  foreach v_key in array v_allowed
  loop
    v_value := coalesce((p_buildings->>v_key)::numeric, 0);
    if v_value < 0 or v_value > 100 or v_value <> trunc(v_value) then
      raise exception 'Ungültige Gebäudestufe für %.', v_key;
    end if;
    v_buildings := v_buildings || jsonb_build_object(v_key, v_value);
  end loop;

  update public.galaxy_planets
     set buildings = v_buildings,
         updated_at = now()
   where owner_id = v_user
     and is_homeworld = true
   returning * into v_planet;

  if not found then
    raise exception 'Kein Server-Planet vorhanden.';
  end if;

  return jsonb_build_object(
    'id', v_planet.id,
    'commander_name', v_planet.commander_name,
    'planet_name', v_planet.planet_name,
    'galaxy_no', v_planet.galaxy_no,
    'system_no', v_planet.system_no,
    'position_no', v_planet.position_no,
    'metal', v_planet.metal,
    'crystal', v_planet.crystal,
    'deuterium', v_planet.deuterium,
    'buildings', v_planet.buildings,
    'ships', v_planet.ships,
    'research', v_planet.research,
    'last_resource_update', v_planet.last_resource_update
  );
end;
$$;


revoke all on function public.sync_my_planet_buildings(jsonb) from public, anon;
grant execute on function public.sync_my_planet_buildings(jsonb) to authenticated;

create or replace function public.get_my_planets()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_planets jsonb;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'commander_name', p.commander_name,
        'planet_name', p.planet_name,
        'galaxy_no', p.galaxy_no,
        'system_no', p.system_no,
        'position_no', p.position_no,
        'is_homeworld', p.is_homeworld,
        'has_moon', p.has_moon,
        'metal', p.metal,
        'crystal', p.crystal,
        'deuterium', p.deuterium,
        'buildings', p.buildings,
        'ships', p.ships,
        'research', p.research,
        'last_resource_update', p.last_resource_update
      )
      order by p.is_homeworld desc, p.id
    ),
    '[]'::jsonb
  )
  into v_planets
  from public.galaxy_planets p
  where p.owner_id = v_user;

  return v_planets;
end;
$$;

revoke all on function public.get_my_planets() from public, anon;
grant execute on function public.get_my_planets() to authenticated;

comment on function public.get_my_planets() is
'Returns the authenticated commander''s own planets only, with their saved planet-level state for the STARFORGE planet manager.';
