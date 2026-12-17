-- PROJECT GALAXY · Multiplayer directory v2
-- Additive migration. Does not modify or delete existing game saves or player data.
-- Run once in Supabase SQL Editor as project owner.

create index if not exists galaxy_planets_galaxy_system_position_idx
on public.galaxy_planets (galaxy_no, system_no, position_no);

-- Public, read-only directory: only commander display name and planet location.
-- Never returns email addresses, resources, buildings, ships, research, or owner UUIDs.
create or replace function public.get_galaxy_directory()
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'commander_name', coalesce(nullif(cp.commander_name, ''), 'Kommandant'),
        'planet_name', gp.planet_name,
        'galaxy_no', gp.galaxy_no,
        'system_no', gp.system_no,
        'position_no', gp.position_no,
        'is_you', gp.owner_id = v_user
      )
      order by gp.galaxy_no, gp.system_no, gp.position_no
    ),
    '[]'::jsonb
  )
  into v_result
  from public.galaxy_planets gp
  left join public.commander_profiles cp on cp.user_id = gp.owner_id;

  return v_result;
end;
$$;

revoke all on function public.get_galaxy_directory() from public, anon;
grant execute on function public.get_galaxy_directory() to authenticated;

comment on function public.get_galaxy_directory() is
'Returns public commander names and planet coordinates only; never exposes private planet state.';
