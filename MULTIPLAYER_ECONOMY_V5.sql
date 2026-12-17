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
