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
