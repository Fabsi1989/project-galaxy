-- STARFORGE · Transport history V15
-- Keep recent completed deliveries visible as reports in the fleet overview.
begin;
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
  select coalesce(jsonb_agg(q.item order by q.created_at desc),'[]'::jsonb)
    into v_result
  from (
    select m.created_at,
      jsonb_build_object(
        'id',m.id,'source_planet_id',m.source_planet_id,'target_planet_id',m.target_planet_id,
        'source_planet_name',s.planet_name,'target_planet_name',t.planet_name,
        'transporter_count',m.transporter_count,'metal',m.metal,'crystal',m.crystal,
        'deuterium',m.deuterium,'delivered_metal',m.delivered_metal,
        'delivered_crystal',m.delivered_crystal,'delivered_deuterium',m.delivered_deuterium,
        'status',m.status,'launched_at',m.launched_at,'arrives_at',m.arrives_at,
        'returns_at',m.returns_at
      ) as item
    from public.galaxy_transport_missions m
    left join public.galaxy_planets s on s.id=m.source_planet_id and s.owner_id=v_user
    left join public.galaxy_planets t on t.id=m.target_planet_id and t.owner_id=v_user
    where m.owner_id=v_user
    order by m.created_at desc
    limit 30
  ) q;
  return v_result;
end;
$$;
revoke all on function public.get_my_transport_missions() from public,anon;
grant execute on function public.get_my_transport_missions() to authenticated;
commit;
