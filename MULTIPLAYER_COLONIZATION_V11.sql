-- STARFORGE · Coordinate support for player colonies V11
-- Preserve existing coordinates, but allow colonies to be created at chosen coordinates.
-- Run after MULTIPLAYER_COLONIZATION_V10.sql.

begin;

-- Convert only columns that are still generated; some installations already
-- have ordinary stored coordinate columns from earlier schema adjustments.
do $migration$
declare
  v_generated "char";
begin
  select a.attgenerated into v_generated
    from pg_attribute a
   where a.attrelid = 'public.galaxy_planets'::regclass
     and a.attname = 'system_no' and not a.attisdropped;
  if v_generated = 's' then
    alter table public.galaxy_planets alter column system_no drop expression;
  end if;

  select a.attgenerated into v_generated
    from pg_attribute a
   where a.attrelid = 'public.galaxy_planets'::regclass
     and a.attname = 'position_no' and not a.attisdropped;
  if v_generated = 's' then
    alter table public.galaxy_planets alter column position_no drop expression;
  end if;
end
$migration$;

alter table public.galaxy_planets
  alter column system_no set not null,
  alter column position_no set not null;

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

  if exists (
    select 1 from public.galaxy_planets
     where galaxy_no=v_mission.galaxy_no and system_no=v_mission.system_no
       and position_no=v_mission.position_no
  ) then raise exception 'Diese Position ist inzwischen besetzt.'; end if;

  select commander_name into v_name
    from public.galaxy_planets
   where owner_id=v_user and is_homeworld=true;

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

  return jsonb_build_object('success',true,'planet',jsonb_build_object(
    'id',v_planet.id,'planet_name',v_planet.planet_name,
    'galaxy_no',v_planet.galaxy_no,'system_no',v_planet.system_no,
    'position_no',v_planet.position_no,'metal',v_planet.metal,
    'crystal',v_planet.crystal,'deuterium',v_planet.deuterium
  ));
end;
$$;

revoke all on function public.complete_colony_mission(bigint) from public, anon;
grant execute on function public.complete_colony_mission(bigint) to authenticated;

-- New homeworlds also need valid explicit coordinates after dropping generated expressions.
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
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;

  select * into v_planet
    from public.galaxy_planets
   where owner_id=v_user and is_homeworld=true
   limit 1;
  if found then
    return jsonb_build_object(
      'id',v_planet.id,'owner_id',v_planet.owner_id,'commander_name',v_planet.commander_name,
      'planet_name',v_planet.planet_name,'galaxy_no',v_planet.galaxy_no,
      'system_no',v_planet.system_no,'position_no',v_planet.position_no,
      'metal',v_planet.metal,'crystal',v_planet.crystal,'deuterium',v_planet.deuterium,
      'buildings',v_planet.buildings,'ships',v_planet.ships,'research',v_planet.research,
      'last_resource_update',v_planet.last_resource_update
    );
  end if;

  select commander_name into v_name from public.commander_profiles where user_id=v_user;

  loop
    v_attempt := v_attempt + 1;
    if v_attempt > 100 then raise exception 'Keine freien Startkoordinaten gefunden. Bitte erneut versuchen.'; end if;
    v_galaxy := floor(random()*9)::integer + 1;
    v_system := floor(random()*1000)::integer + 1;
    v_position := floor(random()*15)::integer + 1;
    exit when not exists (
      select 1 from public.galaxy_planets
       where galaxy_no=v_galaxy and system_no=v_system and position_no=v_position
    );
  end loop;

  insert into public.galaxy_planets(
    owner_id,commander_name,galaxy_no,system_no,position_no,is_homeworld
  ) values (
    v_user,coalesce(nullif(v_name,''),'Kommandant'),v_galaxy,v_system,v_position,true
  ) returning * into v_planet;

  return jsonb_build_object(
    'id',v_planet.id,'owner_id',v_planet.owner_id,'commander_name',v_planet.commander_name,
    'planet_name',v_planet.planet_name,'galaxy_no',v_planet.galaxy_no,
    'system_no',v_planet.system_no,'position_no',v_planet.position_no,
    'metal',v_planet.metal,'crystal',v_planet.crystal,'deuterium',v_planet.deuterium,
    'buildings',v_planet.buildings,'ships',v_planet.ships,'research',v_planet.research,
    'last_resource_update',v_planet.last_resource_update
  );
end;
$$;

revoke all on function public.get_or_create_my_planet() from public, anon;
grant execute on function public.get_or_create_my_planet() to authenticated;

commit;
