-- STARFORGE · Multi-planet compatibility V7
-- Keeps all existing single-planet game functions explicitly anchored to the homeworld.
-- This prevents an arbitrary colony row from being selected after V6 removed UNIQUE(owner_id).
-- This migration does NOT yet enable colonization or planet switching.

-- PROJECT GALAXY · Server-side resource economy v5
-- Additive migration. Does not alter or delete accounts, existing saves,
-- commander profiles, rankings, planets, or coordinates.
-- Run once in Supabase SQL Editor as project owner.
--
-- This first economy step moves resource accrual to a trusted database function.
-- Client-side spending/build queues are NOT server-authoritative yet; that is
-- the next migration after this function is verified.

create or replace function public.collect_my_planet_resources()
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
   where owner_id = v_user
     and is_homeworld = true
   for update;

  if not found then
    raise exception 'Kein Server-Planet vorhanden. Bitte zuerst get_or_create_my_planet aufrufen.';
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
   where owner_id = v_user
     and is_homeworld = true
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

revoke all on function public.collect_my_planet_resources() from public, anon;
grant execute on function public.collect_my_planet_resources() to authenticated;

comment on function public.collect_my_planet_resources() is
'Atomically accrues a player''s planet resources on the server using server-stored buildings, energy balance, storage caps and elapsed time. Client cannot choose the amount.';

-- PROJECT GALAXY · Server building synchronization v6
-- Synchronizes the authenticated player's local building levels to the server.
-- Resource accrual is collected with the PREVIOUS server levels before levels change.
-- This does not change accounts, saves, resources, planets, or coordinates.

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

comment on function public.sync_my_planet_buildings(jsonb) is
'Validates and syncs the authenticated player building levels. Accrues resources with old server levels before applying new levels.';

-- PROJECT GALAXY · Planet rename RPC v1
-- Additive migration: preserves all existing planets and player data.
-- Run once in the Supabase SQL Editor.

create or replace function public.rename_my_planet(p_new_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(p_new_name);
  v_planet public.galaxy_planets%rowtype;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;
  if v_name is null or char_length(v_name) < 3 or char_length(v_name) > 30 then
    raise exception 'Der Planetennamen muss 3 bis 30 Zeichen lang sein.';
  end if;

  update public.galaxy_planets
  set planet_name = v_name, updated_at = now()
  where owner_id = v_user
    and is_homeworld = true
  returning * into v_planet;

  if v_planet.id is null then
    raise exception 'Dein Server-Planet wurde nicht gefunden.';
  end if;

  return jsonb_build_object(
    'id', v_planet.id,
    'owner_id', v_planet.owner_id,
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
    'created_at', v_planet.created_at,
    'updated_at', v_planet.updated_at
  );
end;
$$;

revoke all on function public.rename_my_planet(text) from public, anon;
grant execute on function public.rename_my_planet(text) to authenticated;
