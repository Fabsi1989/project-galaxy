-- STARFORGE · Secure colonization and fleet sync V10
-- Adds server-authoritative colony ship inventory and colonization missions.
-- Existing planets, saves, resources and coordinates are preserved.
-- Run once in Supabase SQL Editor as project owner.

begin;

create table if not exists public.galaxy_colony_missions (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  galaxy_no integer not null check (galaxy_no between 1 and 9),
  system_no integer not null check (system_no between 1 and 1000),
  position_no integer not null check (position_no between 1 and 15),
  status text not null default 'in_transit' check (status in ('in_transit','completed','failed')),
  launched_at timestamptz not null default now(),
  arrives_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists galaxy_colony_missions_owner_idx
  on public.galaxy_colony_missions(owner_id, status, arrives_at);

create unique index if not exists galaxy_colony_missions_reserved_coordinate
  on public.galaxy_colony_missions(galaxy_no, system_no, position_no)
  where status = 'in_transit';

alter table public.galaxy_colony_missions enable row level security;
revoke all on public.galaxy_colony_missions from anon, authenticated;

-- Validate and synchronize the fleet inventory supplied by the signed-in commander.
create or replace function public.sync_my_planet_fleet(p_ships jsonb)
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
  if p_ships is null or jsonb_typeof(p_ships) <> 'object' then
    raise exception 'Ungültige Flottendaten.';
  end if;

  for v_key in select jsonb_object_keys(p_ships) loop
    if not (v_key = any(v_allowed)) then raise exception 'Unbekannter Schiffstyp: %', v_key; end if;
    if jsonb_typeof(p_ships->v_key) <> 'number' then raise exception 'Ungültige Anzahl für %.', v_key; end if;
    v_count := (p_ships->>v_key)::integer;
    if v_count < 0 or v_count > 100000 or (p_ships->>v_key)::numeric <> v_count then
      raise exception 'Ungültige Anzahl für %.', v_key;
    end if;
  end loop;

  perform public.collect_my_planet_resources();

  foreach v_key in array v_allowed loop
    v_count := coalesce((p_ships->>v_key)::integer, 0);
    v_ships := v_ships || jsonb_build_object(v_key, v_count);
  end loop;

  update public.galaxy_planets
     set ships = v_ships, updated_at = now()
   where owner_id = v_user and is_homeworld = true
   returning * into v_planet;

  if not found then raise exception 'Heimatplanet nicht gefunden.'; end if;
  return jsonb_build_object('id',v_planet.id,'ships',v_planet.ships);
end;
$$;

revoke all on function public.sync_my_planet_fleet(jsonb) from public, anon;
grant execute on function public.sync_my_planet_fleet(jsonb) to authenticated;

-- Launch a colony mission. A server-stored colony ship is consumed immediately.
create or replace function public.launch_colony_mission(
  p_galaxy_no integer,
  p_system_no integer,
  p_position_no integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_home public.galaxy_planets%rowtype;
  v_mission public.galaxy_colony_missions%rowtype;
  v_colonies integer;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  if p_galaxy_no not between 1 and 9 or p_system_no not between 1 and 1000 or p_position_no not between 1 and 15 then
    raise exception 'Ungültige Zielkoordinaten.';
  end if;

  select * into v_home
    from public.galaxy_planets
   where owner_id = v_user and is_homeworld = true
   for update;
  if not found then raise exception 'Heimatplanet nicht gefunden.'; end if;

  if exists (
    select 1 from public.galaxy_planets
     where galaxy_no=p_galaxy_no and system_no=p_system_no and position_no=p_position_no
  ) then raise exception 'Diese Position ist bereits besetzt.'; end if;

  if exists (
    select 1 from public.galaxy_colony_missions
     where galaxy_no=p_galaxy_no and system_no=p_system_no and position_no=p_position_no and status='in_transit'
  ) then raise exception 'Diese Position ist bereits für eine Kolonie reserviert.'; end if;

  select count(*) into v_colonies from public.galaxy_planets where owner_id=v_user;
  if v_colonies >= 9 then raise exception 'Du hast bereits die maximale Anzahl von 9 Planeten.'; end if;

  if coalesce((v_home.ships->>'colony')::integer,0) < 1 then
    raise exception 'Du benötigst ein fertiges Kolonieschiff auf deinem Heimatplaneten.';
  end if;

  update public.galaxy_planets
     set ships=jsonb_set(coalesce(ships,'{}'::jsonb),'{colony}',
          to_jsonb(greatest(0,coalesce((ships->>'colony')::integer,0)-1)),true),
         updated_at=now()
   where id=v_home.id;

  insert into public.galaxy_colony_missions(owner_id,galaxy_no,system_no,position_no,arrives_at)
  values(v_user,p_galaxy_no,p_system_no,p_position_no,now()+interval '60 seconds')
  returning * into v_mission;

  return jsonb_build_object(
    'id',v_mission.id,'galaxy_no',v_mission.galaxy_no,'system_no',v_mission.system_no,
    'position_no',v_mission.position_no,'status',v_mission.status,
    'launched_at',v_mission.launched_at,'arrives_at',v_mission.arrives_at
  );
end;
$$;

revoke all on function public.launch_colony_mission(integer,integer,integer) from public, anon;
grant execute on function public.launch_colony_mission(integer,integer,integer) to authenticated;

create or replace function public.get_my_colony_missions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_user uuid := auth.uid(); v_result jsonb;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',id,'galaxy_no',galaxy_no,'system_no',system_no,'position_no',position_no,
    'status',status,'launched_at',launched_at,'arrives_at',arrives_at
  ) order by created_at desc),'[]'::jsonb)
  into v_result
  from public.galaxy_colony_missions
  where owner_id=v_user and status='in_transit';
  return v_result;
end;
$$;

revoke all on function public.get_my_colony_missions() from public, anon;
grant execute on function public.get_my_colony_missions() to authenticated;

-- Complete an arrived mission and create the colony exactly once.
create or replace function public.complete_colony_mission(p_mission_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_mission public.galaxy_colony_missions%rowtype;
  v_planet public.galaxy_planets%rowtype;
  v_name text;
  v_count integer;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;

  select * into v_mission
    from public.galaxy_colony_missions
   where id=p_mission_id and owner_id=v_user
   for update;
  if not found then raise exception 'Koloniemission nicht gefunden.'; end if;
  if v_mission.status='completed' then
    select * into v_planet from public.galaxy_planets
     where owner_id=v_user and galaxy_no=v_mission.galaxy_no
       and system_no=v_mission.system_no and position_no=v_mission.position_no;
    if found then
      return jsonb_build_object('success',true,'planet',jsonb_build_object(
        'id',v_planet.id,'planet_name',v_planet.planet_name,'galaxy_no',v_planet.galaxy_no,
        'system_no',v_planet.system_no,'position_no',v_planet.position_no));
    end if;
    raise exception 'Kolonie wurde bereits abgeschlossen, aber nicht gefunden.';
  end if;
  if v_mission.status <> 'in_transit' then raise exception 'Diese Mission ist nicht mehr aktiv.'; end if;
  if now() < v_mission.arrives_at then raise exception 'Dein Kolonieschiff ist noch unterwegs.'; end if;

  select count(*) into v_count from public.galaxy_planets where owner_id=v_user;
  if v_count >= 9 then raise exception 'Du hast bereits die maximale Anzahl von 9 Planeten.'; end if;

  select commander_name into v_name from public.commander_profiles where user_id=v_user;

  insert into public.galaxy_planets(
    owner_id,commander_name,planet_name,galaxy_no,system_no,position_no,
    metal,crystal,deuterium,buildings,ships,research,is_homeworld,last_resource_update
  ) values (
    v_user,coalesce(nullif(v_name,''),'Kommandant'),'Neue Kolonie',
    v_mission.galaxy_no,v_mission.system_no,v_mission.position_no,
    500,350,150,
    '{"metalMine":1,"crystalMine":1,"deutMine":1,"solar":2,"fusion":0,"robot":0,"shipyard":0,"lab":0,"metalStore":0,"crystalStore":0,"deutTank":0,"defense":0}'::jsonb,
    '{}'::jsonb,'{}'::jsonb,false,now()
  ) returning * into v_planet;

  update public.galaxy_colony_missions set status='completed' where id=v_mission.id;

  return jsonb_build_object(
    'success',true,'planet',jsonb_build_object(
      'id',v_planet.id,'planet_name',v_planet.planet_name,
      'galaxy_no',v_planet.galaxy_no,'system_no',v_planet.system_no,
      'position_no',v_planet.position_no,'metal',v_planet.metal,
      'crystal',v_planet.crystal,'deuterium',v_planet.deuterium
    )
  );
end;
$$;

revoke all on function public.complete_colony_mission(bigint) from public, anon;
grant execute on function public.complete_colony_mission(bigint) to authenticated;

commit;
