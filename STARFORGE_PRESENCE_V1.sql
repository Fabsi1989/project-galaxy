-- STARFORGE Live Presence v1
-- Run once in Supabase SQL Editor after STARFORGE_ADMIN_V1.sql.
begin;

create table if not exists public.starforge_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
alter table public.starforge_presence enable row level security;
revoke all on public.starforge_presence from anon, authenticated;

create or replace function public.starforge_heartbeat()
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_seen timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Anmeldung erforderlich.';
  end if;
  insert into public.starforge_presence(user_id,last_seen_at)
  values(auth.uid(),v_seen)
  on conflict(user_id) do update set last_seen_at=excluded.last_seen_at;
  return v_seen;
end;
$$;
revoke all on function public.starforge_heartbeat() from public, anon;
grant execute on function public.starforge_heartbeat() to authenticated;

create or replace function public.get_starforge_admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_total bigint;
  v_new_week bigint;
  v_active_day bigint;
  v_online bigint;
  v_players jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.starforge_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'Zugriff verweigert: Administratorrechte erforderlich.';
  end if;

  select count(*) into v_total from auth.users;
  select count(*) into v_new_week from auth.users u
    where u.created_at >= now() - interval '7 days';
  select count(*) into v_active_day from auth.users u
    where exists (select 1 from public.game_saves s
      where s.user_id=u.id and s.updated_at >= now()-interval '24 hours');
  select count(*) into v_online from public.starforge_presence p
    where p.last_seen_at >= now()-interval '2 minutes';

  select coalesce(jsonb_agg(row_to_json(p)::jsonb order by p.created_at desc), '[]'::jsonb)
  into v_players
  from (
    select
      u.id as user_id,
      coalesce(nullif(cp.commander_name, ''), 'Unbenannter Kommandant') as commander_name,
      u.created_at,
      gs.updated_at as last_save_at,
      pr.last_seen_at,
      coalesce(pr.last_seen_at >= now()-interval '2 minutes',false) as is_online,
      (select count(*) from public.galaxy_planets gp where gp.owner_id=u.id) as planet_count
    from auth.users u
    left join public.commander_profiles cp on cp.user_id=u.id
    left join public.game_saves gs on gs.user_id=u.id
    left join public.starforge_presence pr on pr.user_id=u.id
    order by u.created_at desc
    limit 30
  ) p;

  return jsonb_build_object(
    'total_players',v_total,
    'new_players_7d',v_new_week,
    'active_players_24h',v_active_day,
    'online_players',v_online,
    'players',v_players,
    'generated_at',now()
  );
end;
$$;
revoke all on function public.get_starforge_admin_overview() from public, anon;
grant execute on function public.get_starforge_admin_overview() to authenticated;

commit;
