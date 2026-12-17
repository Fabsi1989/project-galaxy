-- PROJECT GALAXY · Random OGame-style homeworld coordinates
-- Additive migration. Existing planets keep their current coordinates.
-- Run once in Supabase SQL Editor.

begin;

-- Convert the existing generated coordinate columns into normal stored columns.
-- Their current values are retained, so existing players do not move.
alter table public.galaxy_planets
  alter column system_no drop expression,
  alter column position_no drop expression;

alter table public.galaxy_planets
  alter column system_no set not null,
  alter column position_no set not null;

create unique index if not exists galaxy_planets_unique_coordinates
  on public.galaxy_planets (galaxy_no, system_no, position_no);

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

  select * into v_planet
  from public.galaxy_planets
  where owner_id = v_user;

  if v_planet.id is null then
    select commander_name into v_name
    from public.commander_profiles
    where user_id = v_user;

    -- Random free slot in galaxy 1: 1,000 systems × 15 positions.
    -- The unique index prevents two players receiving the same coordinates.
    loop
      v_attempt := v_attempt + 1;
      if v_attempt > 30000 then
        raise exception 'Kein freier Planetenplatz gefunden.';
      end if;

      v_galaxy := 1;
      v_system := floor(random() * 1000)::integer + 1;
      v_position := floor(random() * 15)::integer + 1;

      insert into public.galaxy_planets
        (owner_id, commander_name, galaxy_no, system_no, position_no)
      values
        (v_user, coalesce(nullif(v_name, ''), 'Kommandant'),
         v_galaxy, v_system, v_position)
      on conflict do nothing
      returning * into v_planet;

      if v_planet.id is not null then
        exit;
      end if;

      -- Another simultaneous login may have created this user's planet.
      select * into v_planet
      from public.galaxy_planets
      where owner_id = v_user;

      if v_planet.id is not null then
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

commit;
