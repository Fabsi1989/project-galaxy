-- STARFORGE Admin Notifications v1
-- Run once in Supabase SQL Editor after STARFORGE_ADMIN_V1.sql.
begin;

create table if not exists public.starforge_admin_notifications (
  id bigint generated always as identity primary key,
  event_type text not null default 'new_registration',
  player_id uuid references auth.users(id) on delete set null,
  player_name text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

alter table public.starforge_admin_notifications enable row level security;
revoke all on public.starforge_admin_notifications from anon, authenticated;

create or replace function public.starforge_record_registration()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.starforge_admin_notifications(event_type,player_id)
  values ('new_registration',new.id);
  return new;
end;
$$;

drop trigger if exists starforge_auth_user_registered on auth.users;
create trigger starforge_auth_user_registered
after insert on auth.users
for each row execute function public.starforge_record_registration();

create or replace function public.get_starforge_admin_notifications()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_items jsonb;
  v_unread bigint;
begin
  if auth.uid() is null or not exists (
    select 1 from public.starforge_admins a where a.user_id=auth.uid()
  ) then
    raise exception 'Zugriff verweigert: Administratorrechte erforderlich.';
  end if;

  select count(*) into v_unread
  from public.starforge_admin_notifications
  where read_at is null;

  select coalesce(jsonb_agg(row_to_json(n)::jsonb order by n.created_at desc),'[]'::jsonb)
  into v_items
  from (
    select
      x.id,
      x.event_type,
      x.player_id,
      coalesce(nullif(cp.commander_name,''),'Neuer Kommandant') as player_name,
      x.created_at,
      x.read_at
    from public.starforge_admin_notifications x
    left join public.commander_profiles cp on cp.user_id=x.player_id
    order by x.created_at desc
    limit 30
  ) n;

  return jsonb_build_object('unread_count',v_unread,'notifications',v_items,'generated_at',now());
end;
$$;

create or replace function public.mark_starforge_admin_notifications_read()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.starforge_admins a where a.user_id=auth.uid()
  ) then
    raise exception 'Zugriff verweigert: Administratorrechte erforderlich.';
  end if;
  update public.starforge_admin_notifications
  set read_at=now()
  where read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.get_starforge_admin_notifications() from public, anon;
grant execute on function public.get_starforge_admin_notifications() to authenticated;
revoke all on function public.mark_starforge_admin_notifications_read() from public, anon;
grant execute on function public.mark_starforge_admin_notifications_read() to authenticated;

commit;
