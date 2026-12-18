-- STARFORGE · Own-planet resource transport V14
-- Server-authoritative transporter missions between planets of the same commander.

begin;

create table if not exists public.galaxy_transport_missions (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_planet_id bigint not null references public.galaxy_planets(id) on delete cascade,
  target_planet_id bigint not null references public.galaxy_planets(id) on delete cascade,
  transporter_count integer not null check (transporter_count > 0),
  metal numeric not null default 0 check (metal >= 0),
  crystal numeric not null default 0 check (crystal >= 0),
  deuterium numeric not null default 0 check (deuterium >= 0),
  delivered_metal numeric not null default 0,
  delivered_crystal numeric not null default 0,
  delivered_deuterium numeric not null default 0,
  status text not null default 'in_transit' check (status in ('in_transit','returning','completed')),
  launched_at timestamptz not null default now(),
  arrives_at timestamptz not null,
  returns_at timestamptz,
  created_at timestamptz not null default now(),
  check (source_planet_id <> target_planet_id)
);

create index if not exists galaxy_transport_missions_owner_status_idx
  on public.galaxy_transport_missions(owner_id,status,arrives_at,returns_at);

alter table public.galaxy_transport_missions enable row level security;
revoke all on public.galaxy_transport_missions from anon, authenticated;

create or replace function public.send_planet_transport(
  p_source_planet_id bigint,
  p_target_planet_id bigint,
  p_transporter_count integer,
  p_metal numeric,
  p_crystal numeric,
  p_deuterium numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_source public.galaxy_planets%rowtype;
  v_target public.galaxy_planets%rowtype;
  v_cargo numeric;
  v_capacity numeric;
  v_metal numeric := greatest(0,coalesce(p_metal,0));
  v_crystal numeric := greatest(0,coalesce(p_crystal,0));
  v_deuterium numeric := greatest(0,coalesce(p_deuterium,0));
  v_mission public.galaxy_transport_missions%rowtype;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  if p_source_planet_id is null or p_target_planet_id is null
     or p_source_planet_id=p_target_planet_id then
    raise exception 'Bitte wähle zwei unterschiedliche eigene Planeten.';
  end if;
  if p_transporter_count is null or p_transporter_count<1 or p_transporter_count>100000
     or p_metal is null or p_crystal is null or p_deuterium is null
     or p_metal<0 or p_crystal<0 or p_deuterium<0 then
    raise exception 'Ungültige Transportangaben.';
  end if;
  v_cargo:=v_metal+v_crystal+v_deuterium;
  v_capacity:=p_transporter_count*5000;
  if v_cargo<=0 then raise exception 'Bitte gib mindestens eine Ressource an.'; end if;
  if v_cargo>v_capacity then
    raise exception 'Die Fracht überschreitet die Transportkapazität von %.',v_capacity;
  end if;

  -- Lock both owned planets in a stable order to prevent concurrent double-spending.
  perform 1 from public.galaxy_planets
   where owner_id=v_user and id in (p_source_planet_id,p_target_planet_id)
   order by id for update;

  if (select count(*) from public.galaxy_planets
       where owner_id=v_user and id in (p_source_planet_id,p_target_planet_id))<>2 then
    raise exception 'Start- oder Zielplanet gehört nicht zu deinem Imperium.';
  end if;

  -- Settle source production before checking its balance.
  perform public.collect_planet_resources(p_source_planet_id);
  select * into v_source from public.galaxy_planets
   where id=p_source_planet_id and owner_id=v_user for update;
  select * into v_target from public.galaxy_planets
   where id=p_target_planet_id and owner_id=v_user for update;

  if coalesce((v_source.ships->>'transport')::integer,0)<p_transporter_count then
    raise exception 'Auf dem Startplaneten sind nicht genügend Transporter stationiert.';
  end if;
  if v_source.metal<v_metal or v_source.crystal<v_crystal or v_source.deuterium<v_deuterium then
    raise exception 'Auf dem Startplaneten sind nicht genügend Rohstoffe vorhanden.';
  end if;

  update public.galaxy_planets
     set metal=metal-v_metal,
         crystal=crystal-v_crystal,
         deuterium=deuterium-v_deuterium,
         ships=jsonb_set(coalesce(ships,'{}'::jsonb),'{transport}',
           to_jsonb(greatest(0,coalesce((ships->>'transport')::integer,0)-p_transporter_count)),true),
         updated_at=now()
   where id=v_source.id and owner_id=v_user;

  insert into public.galaxy_transport_missions(
    owner_id,source_planet_id,target_planet_id,transporter_count,
    metal,crystal,deuterium,arrives_at
  ) values (
    v_user,v_source.id,v_target.id,p_transporter_count,
    v_metal,v_crystal,v_deuterium,now()+interval '60 seconds'
  ) returning * into v_mission;

  return jsonb_build_object(
    'id',v_mission.id,'source_planet_id',v_source.id,'target_planet_id',v_target.id,
    'transporter_count',v_mission.transporter_count,'metal',v_mission.metal,
    'crystal',v_mission.crystal,'deuterium',v_mission.deuterium,
    'status',v_mission.status,'launched_at',v_mission.launched_at,'arrives_at',v_mission.arrives_at
  );
end;
$$;

create or replace function public.advance_my_transport_missions()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_mission public.galaxy_transport_missions%rowtype;
  v_target public.galaxy_planets%rowtype;
  v_source public.galaxy_planets%rowtype;
  v_metal_cap numeric;
  v_crystal_cap numeric;
  v_deut_cap numeric;
  v_metal numeric;
  v_crystal numeric;
  v_deut numeric;
  v_processed integer := 0;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;

  for v_mission in
    select * from public.galaxy_transport_missions
     where owner_id=v_user and status='in_transit' and arrives_at<=now()
     order by arrives_at for update skip locked
  loop
    select * into v_target from public.galaxy_planets
     where id=v_mission.target_planet_id and owner_id=v_user for update;
    if found then
      v_metal_cap:=5000+greatest(0,coalesce((v_target.buildings->>'metalStore')::numeric,0))*5000;
      v_crystal_cap:=5000+greatest(0,coalesce((v_target.buildings->>'crystalStore')::numeric,0))*5000;
      v_deut_cap:=5000+greatest(0,coalesce((v_target.buildings->>'deutTank')::numeric,0))*5000;
      v_metal:=least(v_mission.metal,greatest(0,v_metal_cap-v_target.metal));
      v_crystal:=least(v_mission.crystal,greatest(0,v_crystal_cap-v_target.crystal));
      v_deut:=least(v_mission.deuterium,greatest(0,v_deut_cap-v_target.deuterium));
      update public.galaxy_planets
         set metal=metal+v_metal,crystal=crystal+v_crystal,deuterium=deuterium+v_deut,updated_at=now()
       where id=v_target.id and owner_id=v_user;
    else
      v_metal:=0; v_crystal:=0; v_deut:=0;
    end if;
    update public.galaxy_transport_missions
       set status='returning',returns_at=now()+interval '60 seconds',
           delivered_metal=v_metal,delivered_crystal=v_crystal,delivered_deuterium=v_deut
     where id=v_mission.id;
    v_processed:=v_processed+1;
  end loop;

  for v_mission in
    select * from public.galaxy_transport_missions
     where owner_id=v_user and status='returning' and returns_at<=now()
     order by returns_at for update skip locked
  loop
    select * into v_source from public.galaxy_planets
     where id=v_mission.source_planet_id and owner_id=v_user for update;
    if found then
      update public.galaxy_planets
         set ships=jsonb_set(coalesce(ships,'{}'::jsonb),'{transport}',
           to_jsonb(coalesce((ships->>'transport')::integer,0)+v_mission.transporter_count),true),
           updated_at=now()
       where id=v_source.id and owner_id=v_user;
    end if;
    update public.galaxy_transport_missions set status='completed' where id=v_mission.id;
    v_processed:=v_processed+1;
  end loop;

  return jsonb_build_object('processed',v_processed);
end;
$$;

create or replace function public.get_my_transport_missions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
  if v_user is null then raise exception 'Anmeldung erforderlich.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',m.id,'source_planet_id',m.source_planet_id,'target_planet_id',m.target_planet_id,
    'source_planet_name',s.planet_name,'target_planet_name',t.planet_name,
    'transporter_count',m.transporter_count,'metal',m.metal,'crystal',m.crystal,
    'deuterium',m.deuterium,'delivered_metal',m.delivered_metal,
    'delivered_crystal',m.delivered_crystal,'delivered_deuterium',m.delivered_deuterium,
    'status',m.status,'launched_at',m.launched_at,'arrives_at',m.arrives_at,
    'returns_at',m.returns_at
  ) order by m.created_at desc),'[]'::jsonb)
  into v_result
  from public.galaxy_transport_missions m
  left join public.galaxy_planets s on s.id=m.source_planet_id and s.owner_id=v_user
  left join public.galaxy_planets t on t.id=m.target_planet_id and t.owner_id=v_user
  where m.owner_id=v_user and m.status<>'completed';
  return v_result;
end;
$$;

revoke all on function public.send_planet_transport(bigint,bigint,integer,numeric,numeric,numeric) from public,anon;
revoke all on function public.advance_my_transport_missions() from public,anon;
revoke all on function public.get_my_transport_missions() from public,anon;
grant execute on function public.send_planet_transport(bigint,bigint,integer,numeric,numeric,numeric) to authenticated;
grant execute on function public.advance_my_transport_missions() to authenticated;
grant execute on function public.get_my_transport_missions() to authenticated;

commit;
