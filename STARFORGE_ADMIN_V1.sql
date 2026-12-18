-- STARFORGE Admin Center v1
-- Additive and server-side protected. Run once in Supabase SQL Editor.
-- The initial administrator is resolved by the authenticated account email.
begin;

create table if not exists public.starforge_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.starforge_admins enable row level security;
revoke all on public.starforge_admins from anon, authenticated;

create or replace function public.is_starforge_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.starforge_admins a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_starforge_admin() from public, anon;
grant execute on function public.is_starforge_admin() to authenticated;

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
  v_players jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.starforge_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'Zugriff verweigert: Administratorrechte erforderlich.';
  end if;

  select count(*) into v_total from auth.users;

  select count(*) into v_new_week
  from auth.users u
  where u.created_at >= now() - interval '7 days';

  select count(*) into v_active_day
  from auth.users u
  where exists (
    select 1 from public.game_saves s
    where s.user_id = u.id
      and s.updated_at >= now() - interval '24 hours'
  );

  select coalesce(jsonb_agg(row_to_json(p)::jsonb order by p.created_at desc), '[]'::jsonb)
  into v_players
  from (
    select
      u.id as user_id,
      coalesce(nullif(cp.commander_name, ''), 'Unbenannter Kommandant') as commander_name,
      u.created_at,
      gs.updated_at as last_save_at,
      (select count(*) from public.galaxy_planets gp where gp.owner_id = u.id) as planet_count
    from auth.users u
    left join public.commander_profiles cp on cp.user_id = u.id
    left join public.game_saves gs on gs.user_id = u.id
    order by u.created_at desc
    limit 30
  ) p;

  return jsonb_build_object(
    'total_players', v_total,
    'new_players_7d', v_new_week,
    'active_players_24h', v_active_day,
    'players', v_players,
    'generated_at', now()
  );
end;
$$;

revoke all on function public.get_starforge_admin_overview() from public, anon;
grant execute on function public.get_starforge_admin_overview() to authenticated;

-- Bootstrap the requested owner account. If it is not registered yet, this
-- deliberately fails instead of silently assigning admin to another account.
do $$
declare
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower('Fabianhora@googlemail.com')
  limit 1;

  if v_user_id is null then
    raise exception 'Admin-Konto nicht gefunden. Bitte zuerst mit Fabianhora@googlemail.com in STARFORGE registrieren/anmelden und diese Migration erneut ausführen.';
  end if;

  insert into public.starforge_admins(user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;
end;
$$;

commit;
