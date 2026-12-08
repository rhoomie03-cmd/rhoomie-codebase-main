-- Rhoomie: smaller chatrooms inside a city (Hyderabad and Bangalore to start).
--
-- Run in Supabase → SQL Editor AFTER the pets option file. Safe to run more than once.
--
-- How it works: every message still belongs to a city, and now also to a room
-- inside that city. "general" is the city-wide room that already exists, so all
-- old messages stay where they are. A city with rows in city_sub_rooms shows up
-- in the app as a group you can open; a city with none stays a single room.
-- To add, rename or reorder rooms later, edit city_sub_rooms. No code change needed.
--
-- To undo: drop the trigger, function, table and column at the bottom of this file
-- (see "Undo" there).

create table if not exists public.city_sub_rooms (
  city_slug   text not null references public.cities (slug) on delete cascade,
  slug        text not null check (slug ~ '^[a-z0-9-]+$' and slug <> 'general'),
  name        text not null check (char_length(name) between 1 and 60),
  sort_order  int not null default 0,
  primary key (city_slug, slug)
);

alter table public.city_sub_rooms enable row level security;
drop policy if exists "Anyone can see the rooms inside a city" on public.city_sub_rooms;
create policy "Anyone can see the rooms inside a city"
  on public.city_sub_rooms for select using (true);
grant select on public.city_sub_rooms to anon, authenticated;

-- Starting rooms: main areas where people look for flats. Edit freely.
insert into public.city_sub_rooms (city_slug, slug, name, sort_order) values
  ('hyderabad', 'gachibowli-hitec-city',   'Gachibowli & HITEC City',   1),
  ('hyderabad', 'madhapur-kondapur',       'Madhapur & Kondapur',       2),
  ('hyderabad', 'kukatpally-miyapur',      'Kukatpally & Miyapur',      3),
  ('hyderabad', 'banjara-jubilee-hills',   'Banjara & Jubilee Hills',   4),
  ('hyderabad', 'secunderabad',            'Secunderabad',              5),
  ('bangalore', 'koramangala-hsr',         'Koramangala & HSR Layout',  1),
  ('bangalore', 'indiranagar',             'Indiranagar',               2),
  ('bangalore', 'whitefield',              'Whitefield',                3),
  ('bangalore', 'bellandur-marathahalli',  'Bellandur & Marathahalli',  4),
  ('bangalore', 'electronic-city',         'Electronic City',           5)
on conflict (city_slug, slug) do nothing;

-- Which room a message is in. Existing messages go to the city-wide room.
alter table public.chat_messages add column if not exists room text not null default 'general';
create index if not exists chat_messages_city_room_idx
  on public.chat_messages (city_slug, room, created_at desc);
grant insert (city_slug, body, room) on public.chat_messages to authenticated;

-- A message can only go to the city-wide room or a room that exists in that city.
-- (Who may post in which city is still the "Members post only in their own city" rule.)
create or replace function public.check_chat_room()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  new.room := coalesce(nullif(btrim(new.room), ''), 'general');
  if new.room <> 'general' and not exists (
    select 1 from public.city_sub_rooms r where r.city_slug = new.city_slug and r.slug = new.room
  ) then
    raise exception 'That room does not exist.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists chat_messages_check_room on public.chat_messages;
create trigger chat_messages_check_room
  before insert on public.chat_messages
  for each row execute function public.check_chat_room();

-- Undo (only if you remove this feature):
--   drop trigger if exists chat_messages_check_room on public.chat_messages;
--   drop function if exists public.check_chat_room();
--   drop index if exists public.chat_messages_city_room_idx;
--   alter table public.chat_messages drop column if exists room;
--   drop table if exists public.city_sub_rooms;
