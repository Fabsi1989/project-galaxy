-- STARFORGE · Per-planet selection and economy V11
-- Enables secure loading, resource collection and building sync for any planet owned by the signed-in commander.
-- Existing planets and data are preserved. Run once in Supabase SQL Editor.

begin;

create or replace function public.collect_planet_resources(p_planet_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_planet public.galaxy_planets%rowtype;
  v_now timestamptz := now();
  v_hours numeric;
  v_metal_level numeric;
  v_crystal_level numeric;
  v_deut_level numeric;
  v_solar_level numeric;
  v_fusion_level numeric;
  v_metal_store numeric;
  v_crystal_store numeric;
  v_deut_tank numeric;
  v_power numeric;
  v_need numeric;
  v_ratio numeric;
  v_metal_rate numeric;
  v_crystal_rate numeric;
  v_deut_rate numeric;
  v_metal_cap numeric;
  v_crystal_cap numeric;
  v_deut_cap numeric;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  -- Lock the player's row so simultaneous requests cannot collect the same time twice.
  select *
    into v_planet
    from public.galaxy_planets
   where owner_id = v_user and id = p_planet_id
   for update;

  if not found then
    raise exception 'Planet nicht gefunden oder gehört nicht zu deinem Konto.';
  end if;

  -- Offline accrual is capped at 24 hours per collection.
  v_hours := greatest(
    0,
    least(24, extract(epoch from (v_now - v_planet.last_resource_update)) / 3600.0)
  );

  v_metal_level := greatest(0, coalesce((v_planet.buildings->>'metalMine')::numeric, 0));
  v_crystal_level := greatest(0, coalesce((v_planet.buildings->>'crystalMine')::numeric, 0));
  v_deut_level := greatest(0, coalesce((v_planet.buildings->>'deutMine')::numeric, 0));
  v_solar_level := greatest(0, coalesce((v_planet.buildings->>'solar')::numeric, 0));
  v_fusion_level := greatest(0, coalesce((v_planet.buildings->>'fusion')::numeric, 0));
  v_metal_store := greatest(0, coalesce((v_planet.buildings->>'metalStore')::numeric, 0));
  v_crystal_store := greatest(0, coalesce((v_planet.buildings->>'crystalStore')::numeric, 0));
  v_deut_tank := greatest(0, coalesce((v_planet.buildings->>'deutTank')::numeric, 0));

  v_power := v_solar_level * 28 + v_fusion_level * 180;
  v_need := v_metal_level * 10 + v_crystal_level * 12 + v_deut_level * 18 + v_fusion_level * 8;
  v_ratio := case when v_need <= 0 then 1 else least(1, v_power / v_need) end;

  v_metal_rate := v_metal_level * 75 * v_ratio;
  v_crystal_rate := v_crystal_level * 45 * v_ratio;
  v_deut_rate := v_deut_level * 25 * v_ratio;

  v_metal_cap := 5000 + v_metal_store * 5000;
  v_crystal_cap := 5000 + v_crystal_store * 5000;
  v_deut_cap := 5000 + v_deut_tank * 5000;

  update public.galaxy_planets
     set metal = least(v_metal_cap, metal + v_metal_rate * v_hours),
         crystal = least(v_crystal_cap, crystal + v_crystal_rate * v_hours),
         deuterium = least(v_deut_cap, deuterium + v_deut_rate * v_hours),
         last_resource_update = v_now,
         updated_at = v_now
   where owner_id = v_user and id = p_planet_id
   returning * into v_planet;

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
    'last_resource_update', v_planet.last_resource_update,
    'production', jsonb_build_object(
      'metal_per_hour', v_metal_rate,
      'crystal_per_hour', v_crystal_rate,
      'deuterium_per_hour', v_deut_rate,
      'energy', v_power,
      'energy_need', v_need,
      'energy_ratio', v_ratio
    ),
    'storage', jsonb_build_object(
      'metal', v_metal_cap,
      'crystal', v_crystal_cap,
      'deuterium', v_deut_cap
    ),
    'collected_hours', v_hours
  );
end;
$$;


revoke all on function public.collect_planet_resources(bigint) from public, anon;
grant execute on function public.collect_planet_resources(bigint) to authenticated;

create or replace function public.sync_planet_buildings(p_planet_id bigint, p_buildings jsonb)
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
  perform public.collect_planet_resources(p_planet_id);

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
     and id = p_planet_id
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


revoke all on function public.sync_planet_buildings(bigint,jsonb) from public, anon;
grant execute on function public.sync_planet_buildings(bigint,jsonb) to authenticated;

create or replace function public.sync_planet_fleet(p_planet_id bigint, p_ships jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_planet public.galaxy_planets%rowtype;
  v_key text;
  v_count integer;
  v_allowed text[] := array['fighter','interceptor','bomber','cruiser','battleship','transport','recycler','colony'];
  v_ships jsonb := '{}'::jsonb;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  if p_ships is null or jsonb_typeof(p_ships) <> 'object' then raise exception 'Ungültige Flottendaten.'; end if;
  for v_key in select jsonb_object_keys(p_ships) loop
    if not (v_key = any(v_allowed)) then raise exception 'Unbekannter Schiffstyp: %', v_key; end if;
    if jsonb_typeof(p_ships->v_key) <> 'number' then raise exception 'Ungültige Anzahl für %.', v_key; end if;
    v_count := (p_ships->>v_key)::integer;
    if v_count < 0 or v_count > 100000 or (p_ships->>v_key)::numeric <> v_count then raise exception 'Ungültige Anzahl für %.', v_key; end if;
  end loop;
  perform public.collect_planet_resources(p_planet_id);
  foreach v_key in array v_allowed loop
    v_count := coalesce((p_ships->>v_key)::integer,0);
    v_ships := v_ships || jsonb_build_object(v_key,v_count);
  end loop;
  update public.galaxy_planets set ships=v_ships,updated_at=now()
   where id=p_planet_id and owner_id=v_user returning * into v_planet;
  if not found then raise exception 'Planet nicht gefunden oder Zugriff verweigert.'; end if;
  return jsonb_build_object('id',v_planet.id,'ships',v_planet.ships);
end;
$$;

revoke all on function public.sync_planet_fleet(bigint,jsonb) from public, anon;
grant execute on function public.sync_planet_fleet(bigint,jsonb) to authenticated;

commit;
