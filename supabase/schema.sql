-- Splitly cloud schema for Supabase.
-- Run this file once in a fresh project: SQL Editor -> New query -> paste -> Run.
-- Supabase Auth: enable the Email provider and turn OFF "Confirm email"
-- (Authentication -> Sign In / Providers -> Email). The app maps the user's login
-- to a synthetic email address, so no real email is ever sent or required.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per user. `id` is auth.users.id, including anonymous users.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  login text,
  name text not null,
  color text not null default '#D8F26B',
  avatar_uri text,
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_name_length check (char_length(trim(name)) between 2 and 60)
);

-- Login is separate from @username and used only for sign-in. Older profiles
-- created before password login have login = null until they are upgraded.
alter table public.profiles
  add column if not exists login text;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'profiles_login_format'
       and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_login_format
      check (login is null or login ~ '^[a-z0-9_]{3,30}$');
  end if;
end;
$$;

create unique index if not exists profiles_login_unique_idx
  on public.profiles (lower(login))
  where login is not null;

-- Trips are shared documents. `details` holds participants and expenses as JSON:
-- { "participants": [profileId, ...], "expenses": [{ id, payer, participants, ... }] }
create table if not exists public.trips (
  id text primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  destination text,
  emoji text,
  status text not null default 'active' check (status in ('active', 'completed')),
  completed_at timestamptz,
  details jsonb not null default '{"participants": [], "expenses": []}'::jsonb,
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who can read and edit a trip. The owner is added automatically by a trigger,
-- friends join with an invite code through the join_trip() function.
create table if not exists public.trip_members (
  trip_id text not null references public.trips (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (trip_id, profile_id)
);

-- Friend requests and accepted friendships. A row with status = 'pending' is a
-- request from owner_id to friend_id; accepted friends have a row in both
-- directions. Changes go through the RPCs below, not direct table writes.
create table if not exists public.friendships (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  constraint friendships_status_check check (status in ('pending', 'accepted')),
  check (owner_id <> friend_id)
);

-- Upgrade projects created before friend requests existed. Old one-way rows
-- become pending requests; pairs that had added each other stay friends.
alter table public.friendships
  add column if not exists status text not null default 'pending';

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'friendships_status_check'
       and conrelid = 'public.friendships'::regclass
  ) then
    alter table public.friendships
      add constraint friendships_status_check check (status in ('pending', 'accepted'));
  end if;
end;
$$;

update public.friendships f
   set status = 'accepted'
 where f.status = 'pending'
   and exists (
     select 1
       from public.friendships r
      where r.owner_id = f.friend_id
        and r.friend_id = f.owner_id
   );

create index if not exists trips_owner_idx on public.trips (owner_id);
create index if not exists trips_invite_code_idx on public.trips (invite_code);
create index if not exists trip_members_profile_idx on public.trip_members (profile_id);
create index if not exists friendships_friend_idx on public.friendships (friend_id);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer avoids recursive RLS checks)
-- ---------------------------------------------------------------------------

create or replace function public.is_trip_member(p_trip text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.trip_members m
    where m.trip_id = p_trip
      and m.profile_id = auth.uid()
  );
$$;

create or replace function public.is_trip_owner(p_trip text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.trips t
    where t.id = p_trip
      and t.owner_id = auth.uid()
  );
$$;

-- The creator automatically becomes a member, so the trip is visible right away.
create or replace function public.handle_new_trip()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.trip_members (trip_id, profile_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (trip_id, profile_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_trip_created on public.trips;
create trigger on_trip_created
  after insert on public.trips
  for each row execute function public.handle_new_trip();

-- New password accounts get their profile in the same transaction as the auth
-- user. If the login or @username is already taken, this insert fails and the
-- signup is rolled back, so no orphan auth users are left behind.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  v_name text := trim(coalesce(new.raw_user_meta_data ->> 'name', ''));
  v_login text := lower(trim(coalesce(new.raw_user_meta_data ->> 'login', '')));
  v_color text := coalesce(nullif(new.raw_user_meta_data ->> 'color', ''), '#D8F26B');
begin
  -- Users without registration metadata (for example old anonymous sessions)
  -- keep their existing profile and are not touched by this trigger.
  if v_username = '' or v_name = '' or v_login = '' then
    return new;
  end if;
  if v_color !~ '^#[0-9A-Fa-f]{6}$' then
    v_color := '#D8F26B';
  end if;
  insert into public.profiles (id, name, username, login, color)
  values (new.id, v_name, v_username, v_login, v_color);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Join a trip by its invite code. Returns the trip row.
create or replace function public.join_trip(p_code text)
returns setof public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_trip public.trips;
  v_details jsonb;
  v_participants jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'PROFILE_REQUIRED';
  end if;

  if p_code is null or char_length(trim(p_code)) < 4 then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  select *
    into v_trip
    from public.trips t
   where upper(t.invite_code) = upper(trim(p_code))
   for update;

  if not found then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  insert into public.trip_members (trip_id, profile_id, role)
  values (v_trip.id, v_uid, 'member')
  on conflict (trip_id, profile_id) do nothing;

  v_details := coalesce(v_trip.details, '{"participants": [], "expenses": []}'::jsonb);
  v_participants := coalesce(v_details -> 'participants', '[]'::jsonb);

  if not (v_participants ? v_uid::text) then
    v_participants := v_participants || to_jsonb(v_uid::text);
    v_details := jsonb_set(v_details, '{participants}', v_participants, true);
    update public.trips
       set details = v_details,
           updated_at = now()
     where id = v_trip.id
     returning * into v_trip;
  end if;

  return next v_trip;
end;
$$;

-- Find people by @username or name. Only returns public profile fields.
create or replace function public.search_profiles(p_query text)
returns table (
  id uuid,
  username text,
  name text,
  color text,
  avatar_uri text
)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.username, p.name, p.color, p.avatar_uri
    from public.profiles p
   where p.id <> auth.uid()
     and p_query is not null
     and char_length(trim(p_query)) >= 2
     and (
       p.username ilike '%' || lower(trim(leading '@' from trim(p_query))) || '%'
       or p.name ilike '%' || trim(p_query) || '%'
     )
   order by
     (lower(p.username) = lower(trim(leading '@' from trim(p_query)))) desc,
     p.username
   limit 20;
$$;

-- Pre-flight check for the registration form. Callable before the user has a
-- session. Returns 'login_taken', 'username_taken' or 'ok'.
create or replace function public.check_registration_availability(p_login text, p_username text)
returns text
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_login text := lower(trim(coalesce(p_login, '')));
  v_username text := lower(trim(leading '@' from trim(coalesce(p_username, ''))));
begin
  if v_login <> '' and exists (
    select 1 from public.profiles p where lower(p.login) = v_login
  ) then
    return 'login_taken';
  end if;
  if v_username <> '' and exists (
    select 1 from public.profiles p where lower(p.username) = v_username
  ) then
    return 'username_taken';
  end if;
  return 'ok';
end;
$$;

-- Send a friend request. Returns 'pending' or 'accepted' (when the other person
-- had already sent a request to the current user, the friendship is completed).
create or replace function public.send_friend_request(p_friend uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_friend is null or p_friend = v_uid then
    raise exception 'INVALID_FRIEND';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'PROFILE_REQUIRED';
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_friend) then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  -- Lock both profiles in a stable order so two simultaneous requests between
  -- the same pair cannot both end up pending.
  perform 1
     from public.profiles p
    where p.id in (v_uid, p_friend)
    order by p.id
      for update;

  select f.status
    into v_status
    from public.friendships f
   where f.owner_id = v_uid
     and f.friend_id = p_friend;

  if v_status = 'accepted' then
    insert into public.friendships (owner_id, friend_id, status)
    values (p_friend, v_uid, 'accepted')
    on conflict (owner_id, friend_id) do update set status = 'accepted';
    return 'accepted';
  end if;

  select f.status
    into v_status
    from public.friendships f
   where f.owner_id = p_friend
     and f.friend_id = v_uid;

  if v_status = 'accepted' then
    insert into public.friendships (owner_id, friend_id, status)
    values (v_uid, p_friend, 'accepted')
    on conflict (owner_id, friend_id) do update set status = 'accepted';
    return 'accepted';
  end if;

  if v_status = 'pending' then
    -- The other person already sent a request: accept it right away.
    update public.friendships
       set status = 'accepted'
     where owner_id = p_friend
       and friend_id = v_uid
       and status = 'pending';
    insert into public.friendships (owner_id, friend_id, status)
    values (v_uid, p_friend, 'accepted')
    on conflict (owner_id, friend_id) do update set status = 'accepted';
    return 'accepted';
  end if;

  insert into public.friendships (owner_id, friend_id, status)
  values (v_uid, p_friend, 'pending')
  on conflict (owner_id, friend_id) do nothing;
  return 'pending';
end;
$$;

-- Accept or decline an incoming request from p_requester. Returns true when a
-- pending request was found.
create or replace function public.respond_friend_request(p_requester uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_found boolean := false;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_requester is null or p_requester = v_uid then
    raise exception 'INVALID_FRIEND';
  end if;

  if coalesce(p_accept, false) then
    update public.friendships
       set status = 'accepted'
     where owner_id = p_requester
       and friend_id = v_uid
       and status = 'pending';
    v_found := found;

    if v_found then
      insert into public.friendships (owner_id, friend_id, status)
      values (v_uid, p_requester, 'accepted')
      on conflict (owner_id, friend_id) do update set status = 'accepted';
    end if;
    return v_found;
  end if;

  delete from public.friendships
   where owner_id = p_requester
     and friend_id = v_uid
     and status = 'pending';
  return found;
end;
$$;

-- Cancel an outgoing request or remove an accepted friend. Declining an
-- incoming request is done with respond_friend_request(..., false).
create or replace function public.remove_friend(p_friend uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_friend is null or p_friend = v_uid then
    return;
  end if;

  delete from public.friendships
   where (owner_id = v_uid and friend_id = p_friend)
      or (owner_id = p_friend and friend_id = v_uid and status = 'accepted');
end;
$$;

-- ---------------------------------------------------------------------------
-- Timestamps
-- ---------------------------------------------------------------------------

-- updated_at is always assigned by the server so devices with different clocks
-- agree on which version of a row is newer.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trips_touch_updated_at on public.trips;
create trigger trips_touch_updated_at
  before update on public.trips
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Table permissions
-- ---------------------------------------------------------------------------

-- Table privileges are not granted automatically in every project. Access for
-- signed-in users (including anonymous ones) is still limited by RLS below.
-- `anon` gets nothing: every request requires a session.
grant usage on schema public to anon, authenticated;
revoke all on public.profiles from anon;
revoke all on public.trips from anon;
revoke all on public.trip_members from anon;
revoke all on public.friendships from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update, delete on public.trip_members to authenticated;
-- Friend rows are read directly but changed only through the RPCs below.
grant select on public.friendships to authenticated;
revoke insert, update, delete on public.friendships from authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.friendships enable row level security;

-- profiles: any signed-in user (including anonymous) can read names needed for
-- trips and search; everyone can edit only their own row.
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (auth.uid() is not null);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- trips: only members can read or edit; only the owner can delete.
drop policy if exists "trips_select_member" on public.trips;
create policy "trips_select_member"
  on public.trips for select
  to authenticated
  using (owner_id = auth.uid() or public.is_trip_member(id));

drop policy if exists "trips_insert_own" on public.trips;
create policy "trips_insert_own"
  on public.trips for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "trips_update_member" on public.trips;
create policy "trips_update_member"
  on public.trips for update
  to authenticated
  using (owner_id = auth.uid() or public.is_trip_member(id))
  with check (owner_id = auth.uid() or public.is_trip_member(id));

drop policy if exists "trips_delete_owner" on public.trips;
create policy "trips_delete_owner"
  on public.trips for delete
  to authenticated
  using (owner_id = auth.uid());

-- trip_members: members can see the membership of their trips; only the owner
-- manages it directly (joining goes through join_trip()).
drop policy if exists "trip_members_select_member" on public.trip_members;
create policy "trip_members_select_member"
  on public.trip_members for select
  to authenticated
  using (profile_id = auth.uid() or public.is_trip_owner(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "trip_members_insert_owner" on public.trip_members;
create policy "trip_members_insert_owner"
  on public.trip_members for insert
  to authenticated
  with check (public.is_trip_owner(trip_id));

-- Members can remove themselves (leave a trip); the owner can remove anyone.
drop policy if exists "trip_members_delete_owner" on public.trip_members;
drop policy if exists "trip_members_delete_owner_or_self" on public.trip_members;
create policy "trip_members_delete_owner_or_self"
  on public.trip_members for delete
  to authenticated
  using (profile_id = auth.uid() or public.is_trip_owner(trip_id));

-- friendships: visible only to the two people involved. Writes go through the
-- security definer RPCs send_friend_request / respond_friend_request /
-- remove_friend, so nobody can add themselves to someone else's friend list.
drop policy if exists "friendships_select_own" on public.friendships;
drop policy if exists "friendships_select_involved" on public.friendships;
create policy "friendships_select_involved"
  on public.friendships for select
  to authenticated
  using (owner_id = auth.uid() or friend_id = auth.uid());

drop policy if exists "friendships_insert_own" on public.friendships;
drop policy if exists "friendships_update_involved" on public.friendships;
drop policy if exists "friendships_delete_own" on public.friendships;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------

revoke all on function public.join_trip(text) from public;
revoke all on function public.join_trip(text) from anon;
grant execute on function public.join_trip(text) to authenticated;

revoke all on function public.search_profiles(text) from public;
revoke all on function public.search_profiles(text) from anon;
grant execute on function public.search_profiles(text) to authenticated;

-- Needed on the registration screen before the user has a session.
revoke all on function public.check_registration_availability(text, text) from public;
grant execute on function public.check_registration_availability(text, text) to anon, authenticated;

revoke all on function public.send_friend_request(uuid) from public;
revoke all on function public.send_friend_request(uuid) from anon;
grant execute on function public.send_friend_request(uuid) to authenticated;

revoke all on function public.respond_friend_request(uuid, boolean) from public;
revoke all on function public.respond_friend_request(uuid, boolean) from anon;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;

revoke all on function public.remove_friend(uuid) from public;
revoke all on function public.remove_friend(uuid) from anon;
grant execute on function public.remove_friend(uuid) to authenticated;

revoke all on function public.is_trip_member(text) from public;
grant execute on function public.is_trip_member(text) to authenticated;

revoke all on function public.is_trip_owner(text) from public;
grant execute on function public.is_trip_owner(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter table public.trips replica identity full;
alter table public.trip_members replica identity full;
alter table public.profiles replica identity full;
alter table public.friendships replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'trips'
  ) then
    alter publication supabase_realtime add table public.trips;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'trip_members'
  ) then
    alter publication supabase_realtime add table public.trip_members;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'friendships'
  ) then
    alter publication supabase_realtime add table public.friendships;
  end if;
end;
$$;
