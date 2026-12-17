-- PROJECT GALAXY · Multiplayer foundation v1
-- Additive migration: this does NOT alter or delete game_saves, commander_profiles,
-- commander_rankings, or any existing local/cloud save.
-- Run once in Supabase SQL Editor while signed in as project owner.

create table if not exists public.galaxy_planets (
  id bigint generated always as identity primary key,
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  commander_name text not null default 'Kommandant',
  planet_name text not null default 'Aurelia Prime',
  galaxy_no integer not null default 1,
  system_no integer generated always as (CAST(((id - 1) / 15) + 1 AS integer)) stored,
  position_no integer generated always as (CAST(((id - 1) % 15) + 1 AS integer)) stored,
  metal numeric(18,2) not null default 500 check (metal >= 0),
  crystal numeric(18,2) not null default 350 check (crystal >= 0),
  deuterium numeric(18,2) not null default 150 check (deuterium >= 0),
  buildings jsonb not null default '{"metalMine":1,"crystalMine":1,"deutMine":1,"solar":2,"fusion":0,"robot":0,"shipyard":0,"lab":0,"metalStore":0,"crystalStore":0,"deutTank":0,"defense":0}'::jsonb,
  ships jsonb not null default '{}'::jsonb,
  research jsonb not null default '{}'::jsonb,
  last_resource_update timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (galaxy_no, system_no, position_no)
);

alter table public.galaxy_planets enable row level security;

drop policy if exists "Players can read their own planet" on public.galaxy_planets;
create policy "Players can read their own planet"
on public.galaxy_planets for select to authenticated
using (auth.uid() = owner_id);

-- No client INSERT/UPDATE/DELETE policies: changes must go through trusted RPCs.
revoke all on public.galaxy_planets from anon, authenticated;
grant select on public.galaxy_planets to authenticated;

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
begin
  if v_user is null then
    raise exception 'Anmeldung erforderlich.';
  end if;

  select commander_name into v_name
  from public.commander_profiles
  where user_id = v_user;

  insert into public.galaxy_planets (owner_id, commander_name)
  values (v_user, coalesce(nullif(v_name, ''), 'Kommandant'))
  on conflict (owner_id) do nothing;

  select * into v_planet
  from public.galaxy_planets
  where owner_id = v_user;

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

comment on table public.galaxy_planets is
'Server-owned player planet state. Direct client writes are blocked; use validated SECURITY DEFINER RPCs.';
