-- STARFORGE · Independent planet state + empire research V13
-- Adds safe JSON state storage without changing coordinates or existing resource data.

begin;

alter table public.galaxy_planets
  add column if not exists planet_state jsonb not null default
    '{"defenses":{},"building_queue":[],"shipyard_queue":[]}'::jsonb;

create table if not exists public.commander_research (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  research jsonb not null default '{}'::jsonb,
  research_queue jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.commander_research enable row level security;
revoke all on public.commander_research from anon, authenticated;

-- Seed global research from the homeworld once, preserving existing progress.
insert into public.commander_research(owner_id,research)
select p.owner_id, coalesce(p.research,'{}'::jsonb)
from public.galaxy_planets p
where p.is_homeworld = true
on conflict (owner_id) do nothing;

create or replace function public.get_commander_research()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_user uuid := auth.uid(); v_row public.commander_research%rowtype;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  insert into public.commander_research(owner_id) values(v_user) on conflict(owner_id) do nothing;
  select * into v_row from public.commander_research where owner_id=v_user;
  return jsonb_build_object('research',v_row.research,'research_queue',v_row.research_queue);
end;
$$;

create or replace function public.sync_commander_research(p_research jsonb,p_research_queue jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_user uuid := auth.uid(); v_key text; v_value numeric;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  if p_research is null or jsonb_typeof(p_research)<>'object'
     or p_research_queue is null or jsonb_typeof(p_research_queue)<>'array' then
    raise exception 'Ungültige Forschungsdaten.';
  end if;
  for v_key in select jsonb_object_keys(p_research) loop
    if jsonb_typeof(p_research->v_key)<>'number' then raise exception 'Ungültige Forschungsstufe.'; end if;
    v_value := (p_research->>v_key)::numeric;
    if v_value<0 or v_value>100 or v_value<>trunc(v_value) then raise exception 'Ungültige Forschungsstufe.'; end if;
  end loop;
  insert into public.commander_research(owner_id,research,research_queue,updated_at)
  values(v_user,p_research,p_research_queue,now())
  on conflict(owner_id) do update set research=excluded.research,
    research_queue=excluded.research_queue,updated_at=now();
  return jsonb_build_object('research',p_research,'research_queue',p_research_queue);
end;
$$;

create or replace function public.sync_planet_state(
  p_planet_id bigint,p_planet_state jsonb,
  p_metal numeric,p_crystal numeric,p_deuterium numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_user uuid := auth.uid(); v_planet public.galaxy_planets%rowtype;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  if p_planet_state is null or jsonb_typeof(p_planet_state)<>'object'
     or jsonb_typeof(coalesce(p_planet_state->'defenses','{}'::jsonb))<>'object'
     or jsonb_typeof(coalesce(p_planet_state->'building_queue','[]'::jsonb))<>'array'
     or jsonb_typeof(coalesce(p_planet_state->'shipyard_queue','[]'::jsonb))<>'array'
     or p_metal is null or p_crystal is null or p_deuterium is null
     or p_metal<0 or p_crystal<0 or p_deuterium<0 then
    raise exception 'Ungültiger Planetenstatus oder Ressourcenbestand.';
  end if;
  update public.galaxy_planets
     set metal=p_metal,crystal=p_crystal,deuterium=p_deuterium,
         planet_state=jsonb_build_object(
       'defenses',coalesce(p_planet_state->'defenses','{}'::jsonb),
       'building_queue',coalesce(p_planet_state->'building_queue','[]'::jsonb),
       'shipyard_queue',coalesce(p_planet_state->'shipyard_queue','[]'::jsonb)
     ),updated_at=now()
   where id=p_planet_id and owner_id=v_user
   returning * into v_planet;
  if not found then raise exception 'Planet nicht gefunden oder Zugriff verweigert.'; end if;
  return v_planet.planet_state;
end;
$$;

create or replace function public.get_my_planets()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_user uuid := auth.uid(); v_planets jsonb;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'commander_name',p.commander_name,'planet_name',p.planet_name,
    'galaxy_no',p.galaxy_no,'system_no',p.system_no,'position_no',p.position_no,
    'is_homeworld',p.is_homeworld,'has_moon',p.has_moon,
    'metal',p.metal,'crystal',p.crystal,'deuterium',p.deuterium,
    'buildings',p.buildings,'ships',p.ships,'research',p.research,
    'planet_state',p.planet_state,'last_resource_update',p.last_resource_update
  ) order by p.is_homeworld desc,p.id),'[]'::jsonb)
  into v_planets from public.galaxy_planets p where p.owner_id=v_user;
  return v_planets;
end;
$$;

-- Extend the resource RPC payload with the planet-specific state.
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
  v_metal_level numeric; v_crystal_level numeric; v_deut_level numeric;
  v_solar_level numeric; v_fusion_level numeric;
  v_metal_store numeric; v_crystal_store numeric; v_deut_tank numeric;
  v_power numeric; v_need numeric; v_ratio numeric;
  v_metal_rate numeric; v_crystal_rate numeric; v_deut_rate numeric;
  v_metal_cap numeric; v_crystal_cap numeric; v_deut_cap numeric;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  select * into v_planet from public.galaxy_planets
   where owner_id=v_user and id=p_planet_id for update;
  if not found then raise exception 'Planet nicht gefunden oder gehört nicht zu deinem Konto.'; end if;
  v_hours:=greatest(0,least(24,extract(epoch from(v_now-v_planet.last_resource_update))/3600.0));
  v_metal_level:=greatest(0,coalesce((v_planet.buildings->>'metalMine')::numeric,0));
  v_crystal_level:=greatest(0,coalesce((v_planet.buildings->>'crystalMine')::numeric,0));
  v_deut_level:=greatest(0,coalesce((v_planet.buildings->>'deutMine')::numeric,0));
  v_solar_level:=greatest(0,coalesce((v_planet.buildings->>'solar')::numeric,0));
  v_fusion_level:=greatest(0,coalesce((v_planet.buildings->>'fusion')::numeric,0));
  v_metal_store:=greatest(0,coalesce((v_planet.buildings->>'metalStore')::numeric,0));
  v_crystal_store:=greatest(0,coalesce((v_planet.buildings->>'crystalStore')::numeric,0));
  v_deut_tank:=greatest(0,coalesce((v_planet.buildings->>'deutTank')::numeric,0));
  v_power:=v_solar_level*28+v_fusion_level*180;
  v_need:=v_metal_level*10+v_crystal_level*12+v_deut_level*18+v_fusion_level*8;
  v_ratio:=case when v_need<=0 then 1 else least(1,v_power/v_need) end;
  v_metal_rate:=v_metal_level*75*v_ratio;
  v_crystal_rate:=v_crystal_level*45*v_ratio;
  v_deut_rate:=v_deut_level*25*v_ratio;
  v_metal_cap:=5000+v_metal_store*5000;
  v_crystal_cap:=5000+v_crystal_store*5000;
  v_deut_cap:=5000+v_deut_tank*5000;
  update public.galaxy_planets set
    metal=least(v_metal_cap,metal+v_metal_rate*v_hours),
    crystal=least(v_crystal_cap,crystal+v_crystal_rate*v_hours),
    deuterium=least(v_deut_cap,deuterium+v_deut_rate*v_hours),
    last_resource_update=v_now,updated_at=v_now
   where owner_id=v_user and id=p_planet_id returning * into v_planet;
  return jsonb_build_object(
    'id',v_planet.id,'commander_name',v_planet.commander_name,'planet_name',v_planet.planet_name,
    'galaxy_no',v_planet.galaxy_no,'system_no',v_planet.system_no,'position_no',v_planet.position_no,
    'metal',v_planet.metal,'crystal',v_planet.crystal,'deuterium',v_planet.deuterium,
    'buildings',v_planet.buildings,'ships',v_planet.ships,'research',v_planet.research,
    'planet_state',v_planet.planet_state,'last_resource_update',v_planet.last_resource_update,
    'production',jsonb_build_object('metal_per_hour',v_metal_rate,'crystal_per_hour',v_crystal_rate,
      'deuterium_per_hour',v_deut_rate,'energy',v_power,'energy_need',v_need,'energy_ratio',v_ratio),
    'storage',jsonb_build_object('metal',v_metal_cap,'crystal',v_crystal_cap,'deuterium',v_deut_cap),
    'collected_hours',v_hours
  );
end;
$$;

revoke all on function public.get_commander_research() from public,anon;
revoke all on function public.sync_commander_research(jsonb,jsonb) from public,anon;
revoke all on function public.sync_planet_state(bigint,jsonb,numeric,numeric,numeric) from public,anon;
revoke all on function public.get_my_planets() from public,anon;
revoke all on function public.collect_planet_resources(bigint) from public,anon;
grant execute on function public.get_commander_research() to authenticated;
grant execute on function public.sync_commander_research(jsonb,jsonb) to authenticated;
grant execute on function public.sync_planet_state(bigint,jsonb,numeric,numeric,numeric) to authenticated;
grant execute on function public.get_my_planets() to authenticated;
grant execute on function public.collect_planet_resources(bigint) to authenticated;

commit;
