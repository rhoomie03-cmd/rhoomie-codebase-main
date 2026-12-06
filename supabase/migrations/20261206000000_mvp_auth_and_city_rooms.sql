-- Rhoomie MVP: profiles, cities and live city chatrooms.
-- Run once in Supabase → SQL Editor (or `supabase db push`).
--
-- Safety model: every table has Row Level Security (RLS) switched on.
-- The website talks to the database with a public "anon" key, so these
-- rules are what actually protect people's data.

-- ─────────────────────────────────────────────────────────────
-- Cities. Adding a city later = one row (or flip active to true).
-- ─────────────────────────────────────────────────────────────
create table public.cities (
  slug        text primary key check (slug ~ '^[a-z0-9-]+$'),
  name        text not null,
  active      boolean not null default false,
  sort_order  int not null default 0
);

insert into public.cities (slug, name, active, sort_order) values
  ('bangalore', 'Bangalore', true,  1),
  ('hyderabad', 'Hyderabad', true,  2),
  ('pune',      'Pune',      true,  3),
  ('delhi-ncr', 'Delhi NCR', true,  4),
  ('mumbai',    'Mumbai',    false, 5),
  ('chennai',   'Chennai',   false, 6);

alter table public.cities enable row level security;
create policy "Anyone can see the list of cities"
  on public.cities for select using (true);

-- ─────────────────────────────────────────────────────────────
-- Profiles: one row per account. No phone number or address here,
-- so other members can never read them.
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) between 1 and 80),
  city_slug   text references public.cities (slug),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Logged-in members can see profiles"
  on public.profiles for select to authenticated using (true);

create policy "You can edit only your own profile, and only pick an open city"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (city_slug is null or exists (
      select 1 from public.cities c where c.slug = city_slug and c.active
    ))
  );

-- Create the profile automatically when someone signs up
-- (name comes from the sign-up form, or from Google).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(left(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    ), 80), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Chat messages: one row per message in a city room.
-- ─────────────────────────────────────────────────────────────
create table public.chat_messages (
  id           bigint generated always as identity primary key,
  city_slug    text not null references public.cities (slug),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  sender_name  text not null default '',
  body         text not null check (char_length(body) between 1 and 1000),
  hidden       boolean not null default false,  -- admins set this to hide abuse
  created_at   timestamptz not null default now()
);

create index chat_messages_room_idx on public.chat_messages (city_slug, created_at desc);
create index chat_messages_user_idx on public.chat_messages (user_id, created_at desc);

alter table public.chat_messages enable row level security;

-- Product rule: everyone logged in can READ every open city's room…
create policy "Members can read open city rooms"
  on public.chat_messages for select to authenticated
  using (
    not hidden
    and exists (select 1 from public.cities c where c.slug = city_slug and c.active)
  );

-- …but can only POST in the city on their own profile.
create policy "Members post only in their own city"
  on public.chat_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and city_slug = (select p.city_slug from public.profiles p where p.id = (select auth.uid()))
    and exists (select 1 from public.cities c where c.slug = city_slug and c.active)
  );
-- No update/delete policies: members can't edit or delete; admins use the dashboard.

-- Before saving a message: stamp who sent it, hide phone numbers,
-- and stop spam (max 5 messages per 10 seconds per person).
create function public.prepare_chat_message()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  recent int;
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.hidden := false;
  new.body := btrim(new.body);

  select count(*) into recent
  from public.chat_messages m
  where m.user_id = new.user_id
    and m.created_at > now() - interval '10 seconds';
  if recent >= 5 then
    raise exception 'Too many messages. Please wait a few seconds.'
      using errcode = 'P0001';
  end if;

  select coalesce(p.full_name, 'Member') into new.sender_name
  from public.profiles p where p.id = new.user_id;

  -- Indian mobile numbers, with or without +91 / 0, spaces or dashes.
  new.body := regexp_replace(
    new.body,
    '(\+?91[\s.-]?|\m0)?[6-9]([\s.-]?[0-9]){9}\M',
    '[phone hidden]',
    'g'
  );
  return new;
end;
$$;

create trigger chat_messages_prepare
  before insert on public.chat_messages
  for each row execute function public.prepare_chat_message();

-- Live updates: new messages are pushed to everyone with the room open.
alter publication supabase_realtime add table public.chat_messages;

-- ─────────────────────────────────────────────────────────────
-- Reports: "Report this message". Only admins (dashboard) can read them.
-- ─────────────────────────────────────────────────────────────
create table public.reports (
  id                bigint generated always as identity primary key,
  reporter_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message_id        bigint references public.chat_messages (id) on delete set null,
  reported_user_id  uuid references public.profiles (id) on delete set null,
  reason            text not null check (char_length(reason) between 1 and 200),
  status            text not null default 'open' check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at        timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "Members can file reports as themselves"
  on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────
-- Explicit permissions (newer Supabase projects don't grant these
-- automatically). Column lists keep members from setting fields
-- like `hidden` or `status` themselves.
-- ─────────────────────────────────────────────────────────────
grant usage on schema public to anon, authenticated;
grant select on public.cities to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, city_slug) on public.profiles to authenticated;
grant select on public.chat_messages to authenticated;
grant insert (city_slug, body) on public.chat_messages to authenticated;
grant insert (message_id, reported_user_id, reason) on public.reports to authenticated;
