-- Rhoomie: "Find a roommate" path (Figma Website Functioning: Profile steps 1–4,
-- Profile live, Discover, Filters, Roommate profile, Match, 1:1 Chat).
--
-- Run in Supabase → SQL Editor AFTER the MVP file and the admin dashboard file.
-- Safe to run more than once.
--
-- Privacy rules from Figma that this file enforces:
--   * Phone numbers are never on a profile, and are hidden in 1:1 chat too.
--   * Exact addresses are never stored; only a neighbourhood name.
--   * Lifestyle answers and preferences are private: other people only see
--     the match score and a few friendly tags, worked out by the database.

-- ─────────────────────────────────────────────────────────────
-- 1. Profile card (step 1 "Basics" and step 4 "Photos & bio")
-- ─────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists age           int  check (age between 18 and 99);
alter table public.profiles add column if not exists gender        text check (gender in ('woman', 'man', 'non-binary', 'prefer-not'));
alter table public.profiles add column if not exists occupation    text check (char_length(occupation) <= 60);
alter table public.profiles add column if not exists neighbourhood text check (char_length(neighbourhood) <= 60);
alter table public.profiles add column if not exists bio           text check (char_length(bio) <= 500);
alter table public.profiles add column if not exists interests     text[] not null default '{}' check (cardinality(interests) <= 8);
alter table public.profiles add column if not exists photo_paths   text[] not null default '{}' check (cardinality(photo_paths) <= 4);
alter table public.profiles add column if not exists is_live       boolean not null default false;
alter table public.profiles add column if not exists went_live_at  timestamptz;

grant update (age, gender, occupation, neighbourhood, bio, interests, photo_paths)
  on public.profiles to authenticated;
-- is_live is set only through go_live() below, so a half-filled profile can't appear in Discover.

-- ─────────────────────────────────────────────────────────────
-- 2. Lifestyle answers (step 2). Only the owner can read them.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.lifestyle_answers (
  user_id     uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  sleep       text not null check (sleep in ('early', 'night', 'flexible')),
  food        text not null check (food in ('veg', 'egg', 'non-veg')),
  guests      text not null check (guests in ('rarely', 'sometimes', 'often')),
  cleanliness text not null check (cleanliness in ('relaxed', 'tidy', 'very-tidy')),
  smoking     text not null check (smoking in ('no', 'outside', 'yes')),
  drinking    text not null check (drinking in ('no', 'socially', 'yes')),
  pets        text not null check (pets in ('no', 'ok', 'have')),
  updated_at  timestamptz not null default now()
);

alter table public.lifestyle_answers enable row level security;
drop policy if exists "Own lifestyle answers only" on public.lifestyle_answers;
create policy "Own lifestyle answers only"
  on public.lifestyle_answers for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update on public.lifestyle_answers to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. Preferences (step 3 "Budget & area"). Only the owner can read them.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.preferences (
  user_id          uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  budget_min       int  not null check (budget_min between 1000 and 500000),
  budget_max       int  not null check (budget_max between 1000 and 500000),
  areas            text[] not null default '{}' check (cardinality(areas) <= 6),
  move_in          date,
  room_type        text not null default 'either' check (room_type in ('own-room', 'shared-room', 'either')),
  roommate_gender  text not null default 'any' check (roommate_gender in ('any', 'women', 'men')),
  updated_at       timestamptz not null default now(),
  check (budget_max >= budget_min)
);

alter table public.preferences enable row level security;
drop policy if exists "Own preferences only" on public.preferences;
create policy "Own preferences only"
  on public.preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update on public.preferences to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. Blocks: "I don't want to see this person". Works both ways.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.blocks (
  blocker_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;
drop policy if exists "Own blocks only" on public.blocks;
create policy "Own blocks only"
  on public.blocks for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));

grant select, insert, delete on public.blocks to authenticated;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 5. Match score, 0–100. Worked out inside the database so nobody
--    can read anyone else's raw answers.
--    Budget overlap 25 · lifestyle 50 · areas 10 · move-in month 10 · same city 5
-- ─────────────────────────────────────────────────────────────
create or replace function public.match_score(a uuid, b uuid)
returns int
language plpgsql stable security definer set search_path = ''
as $$
declare
  la public.lifestyle_answers;
  lb public.lifestyle_answers;
  pa public.preferences;
  pb public.preferences;
  pts numeric := 0;
  overlap int;
  narrow int;
  ord text[];
begin
  select * into la from public.lifestyle_answers where user_id = a;
  select * into lb from public.lifestyle_answers where user_id = b;
  select * into pa from public.preferences where user_id = a;
  select * into pb from public.preferences where user_id = b;

  -- Budget: share of the narrower range that overlaps.
  if pa.user_id is not null and pb.user_id is not null then
    overlap := least(pa.budget_max, pb.budget_max) - greatest(pa.budget_min, pb.budget_min);
    narrow  := greatest(least(pa.budget_max - pa.budget_min, pb.budget_max - pb.budget_min), 1000);
    if overlap >= 0 then
      pts := pts + 25 * least(1, (overlap + 1000)::numeric / narrow);
    end if;
    if pa.areas && pb.areas then pts := pts + 10; end if;
    if pa.move_in is null or pb.move_in is null
       or abs(pa.move_in - pb.move_in) <= 31 then
      pts := pts + 10;
    elsif abs(pa.move_in - pb.move_in) <= 62 then
      pts := pts + 5;
    end if;
  end if;

  -- Lifestyle: 7 questions, ~7 points each. Same answer = full, next-door answer = half.
  if la.user_id is not null and lb.user_id is not null then
    pts := pts + case when la.sleep = lb.sleep then 1 when 'flexible' in (la.sleep, lb.sleep) then 0.5 else 0 end * 50.0 / 7;
    ord := array['veg', 'egg', 'non-veg'];
    pts := pts + case abs(array_position(ord, la.food) - array_position(ord, lb.food)) when 0 then 1 when 1 then 0.5 else 0 end * 50.0 / 7;
    ord := array['rarely', 'sometimes', 'often'];
    pts := pts + case abs(array_position(ord, la.guests) - array_position(ord, lb.guests)) when 0 then 1 when 1 then 0.5 else 0 end * 50.0 / 7;
    ord := array['relaxed', 'tidy', 'very-tidy'];
    pts := pts + case abs(array_position(ord, la.cleanliness) - array_position(ord, lb.cleanliness)) when 0 then 1 when 1 then 0.5 else 0 end * 50.0 / 7;
    ord := array['no', 'outside', 'yes'];
    pts := pts + case abs(array_position(ord, la.smoking) - array_position(ord, lb.smoking)) when 0 then 1 when 1 then 0.5 else 0 end * 50.0 / 7;
    ord := array['no', 'socially', 'yes'];
    pts := pts + case abs(array_position(ord, la.drinking) - array_position(ord, lb.drinking)) when 0 then 1 when 1 then 0.5 else 0 end * 50.0 / 7;
    pts := pts + case when la.pets = lb.pets then 1 when 'ok' in (la.pets, lb.pets) then 1 else 0 end * 50.0 / 7;
  end if;

  if (select city_slug from public.profiles where id = a) = (select city_slug from public.profiles where id = b) then
    pts := pts + 5;
  end if;

  return least(100, greatest(0, round(pts)))::int;
end;
$$;
revoke execute on function public.match_score(uuid, uuid) from public, anon, authenticated;

-- Friendly tags for a card ("Vegetarian", "Non-smoker", "Early bird"…).
create or replace function public.lifestyle_tags(target uuid)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select array_remove(array[
    case l.sleep when 'early' then 'Early bird' when 'night' then 'Night owl' end,
    case l.food when 'veg' then 'Vegetarian' when 'egg' then 'Eggetarian' when 'non-veg' then 'Non-veg' end,
    case l.smoking when 'no' then 'Non-smoker' when 'outside' then 'Smokes outside' end,
    case l.cleanliness when 'very-tidy' then 'Very tidy' when 'tidy' then 'Tidy' end,
    case l.pets when 'have' then 'Has a pet' when 'ok' then 'Pet friendly' end,
    case l.guests when 'rarely' then 'Quiet home' when 'often' then 'Social' end
  ], null)
  from public.lifestyle_answers l where l.user_id = target;
$$;
revoke execute on function public.lifestyle_tags(uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 6. "Go live": the last step. Checks the profile is complete first.
-- ─────────────────────────────────────────────────────────────
create or replace function public.go_live()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles;
begin
  if me is null then raise exception 'Please log in again.' using errcode = 'P0001'; end if;
  select * into p from public.profiles where id = me;
  if p.banned_at is not null then
    raise exception 'Your account has been suspended.' using errcode = 'P0001';
  end if;
  if p.full_name is null or p.age is null or p.gender is null or p.city_slug is null then
    raise exception 'Finish step 1 (Basics) first.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.lifestyle_answers where user_id = me) then
    raise exception 'Finish step 2 (Lifestyle) first.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.preferences where user_id = me) then
    raise exception 'Finish step 3 (Budget & area) first.' using errcode = 'P0001';
  end if;
  update public.profiles
     set is_live = true, went_live_at = coalesce(went_live_at, now())
   where id = me;
end;
$$;
revoke execute on function public.go_live() from public, anon;
grant execute on function public.go_live() to authenticated;

-- Hide my profile from Discover again (matches and chats stay).
create or replace function public.pause_profile()
returns void
language sql security definer set search_path = ''
as $$
  update public.profiles set is_live = false where id = auth.uid();
$$;
revoke execute on function public.pause_profile() from public, anon;
grant execute on function public.pause_profile() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 7. Likes ("Say hi") and matches (both said hi).
-- ─────────────────────────────────────────────────────────────
create table if not exists public.likes (
  from_user   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index if not exists likes_to_idx on public.likes (to_user, created_at desc);

alter table public.likes enable row level security;
drop policy if exists "See likes you sent or received" on public.likes;
create policy "See likes you sent or received"
  on public.likes for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

drop policy if exists "Say hi as yourself to a live, unblocked member" on public.likes;
create policy "Say hi as yourself to a live, unblocked member"
  on public.likes for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_live and p.banned_at is null)
    and exists (select 1 from public.profiles p where p.id = to_user and p.is_live and p.banned_at is null)
    and not public.is_blocked_between(from_user, to_user)
  );

grant select on public.likes to authenticated;
grant insert (to_user) on public.likes to authenticated;
-- The policy above calls is_blocked_between as the member, so allow that one call.
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

create table if not exists public.matches (
  id          bigint generated always as identity primary key,
  user_a      uuid not null references public.profiles (id) on delete cascade,
  user_b      uuid not null references public.profiles (id) on delete cascade,
  score       int,
  created_at  timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

alter table public.matches enable row level security;
drop policy if exists "See your own matches" on public.matches;
create policy "See your own matches"
  on public.matches for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));
grant select on public.matches to authenticated;
-- No insert/update/delete for members: matches are made by the trigger below.

create or replace function public.make_match_on_mutual_like()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.likes l where l.from_user = new.to_user and l.to_user = new.from_user) then
    insert into public.matches (user_a, user_b, score)
    values (least(new.from_user, new.to_user), greatest(new.from_user, new.to_user),
            public.match_score(new.from_user, new.to_user))
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists likes_make_match on public.likes;
create trigger likes_make_match
  after insert on public.likes
  for each row execute function public.make_match_on_mutual_like();

-- ─────────────────────────────────────────────────────────────
-- 8. 1:1 chat between matched members.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.direct_messages (
  id          bigint generated always as identity primary key,
  match_id    bigint not null references public.matches (id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists direct_messages_match_idx on public.direct_messages (match_id, created_at desc);

alter table public.direct_messages enable row level security;

create or replace function public.is_match_member(m bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.matches x
    where x.id = m and auth.uid() in (x.user_a, x.user_b)
  );
$$;
revoke execute on function public.is_match_member(bigint) from public, anon;
grant execute on function public.is_match_member(bigint) to authenticated;

drop policy if exists "Read your own 1:1 chats" on public.direct_messages;
create policy "Read your own 1:1 chats"
  on public.direct_messages for select to authenticated
  using (not hidden and public.is_match_member(match_id));

drop policy if exists "Write in your own 1:1 chats" on public.direct_messages;
create policy "Write in your own 1:1 chats"
  on public.direct_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_match_member(match_id));

grant select on public.direct_messages to authenticated;
grant insert (match_id, body) on public.direct_messages to authenticated;

create or replace function public.prepare_direct_message()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  recent int;
  other uuid;
begin
  new.sender_id := auth.uid();
  new.created_at := now();
  new.hidden := false;
  new.body := btrim(new.body);

  if exists (select 1 from public.profiles p where p.id = new.sender_id and p.banned_at is not null) then
    raise exception 'Your account has been suspended.' using errcode = 'P0001';
  end if;

  select case when m.user_a = new.sender_id then m.user_b else m.user_a end into other
  from public.matches m where m.id = new.match_id;
  if public.is_blocked_between(new.sender_id, other) then
    raise exception 'You can''t message this person.' using errcode = 'P0001';
  end if;

  select count(*) into recent from public.direct_messages d
  where d.sender_id = new.sender_id and d.created_at > now() - interval '10 seconds';
  if recent >= 5 then
    raise exception 'Too many messages. Please wait a few seconds.' using errcode = 'P0001';
  end if;

  -- Same phone-number masking as the city rooms.
  new.body := regexp_replace(new.body, '(\+?91[\s.-]?|\m0)?[6-9]([\s.-]?[0-9]){9}\M', '[phone hidden]', 'g');
  return new;
end;
$$;

drop trigger if exists direct_messages_prepare on public.direct_messages;
create trigger direct_messages_prepare
  before insert on public.direct_messages
  for each row execute function public.prepare_direct_message();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages') then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 9. Discover feed and one roommate's card.
-- ─────────────────────────────────────────────────────────────
drop function if exists public.discover_roommates(text, int, text, text, text, int, int);
create or replace function public.discover_roommates(
  f_gender     text default null,   -- 'woman' | 'man' | 'non-binary'
  f_budget_max int  default null,   -- only people whose budget starts at or below this
  f_food       text default null,   -- 'veg' | 'egg' | 'non-veg'
  f_smoking    text default null,   -- 'no' | 'outside' | 'yes'
  f_sleep      text default null,   -- 'early' | 'night' | 'flexible'
  page_size    int  default 30,
  page_offset  int  default 0
)
returns table (
  id uuid, full_name text, age int, gender text, occupation text, neighbourhood text,
  city_slug text, photo_path text, budget_min int, budget_max int, move_in date,
  tags text[], score int, i_said_hi boolean, said_hi_to_me boolean, match_id bigint
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_city text;
  my_pref text;
begin
  if me is null then return; end if;
  select p.city_slug into my_city from public.profiles p where p.id = me;
  select pr.roommate_gender into my_pref from public.preferences pr where pr.user_id = me;

  return query
  select p.id, p.full_name, p.age, p.gender, p.occupation, p.neighbourhood,
         p.city_slug, p.photo_paths[1], pr.budget_min, pr.budget_max, pr.move_in,
         coalesce(public.lifestyle_tags(p.id), '{}'), public.match_score(me, p.id),
         exists (select 1 from public.likes l where l.from_user = me and l.to_user = p.id),
         exists (select 1 from public.likes l where l.from_user = p.id and l.to_user = me),
         (select m.id from public.matches m
           where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id))
  from public.profiles p
  left join public.preferences pr on pr.user_id = p.id
  left join public.lifestyle_answers la on la.user_id = p.id
  where p.is_live and p.banned_at is null and p.id <> me
    and p.city_slug = my_city
    and not public.is_blocked_between(me, p.id)
    and (coalesce(my_pref, 'any') = 'any'
         or (my_pref = 'women' and p.gender = 'woman')
         or (my_pref = 'men' and p.gender = 'man'))
    and (f_gender is null or p.gender = f_gender)
    and (f_budget_max is null or pr.budget_min <= f_budget_max)
    and (f_food is null or la.food = f_food)
    and (f_smoking is null or la.smoking = f_smoking)
    and (f_sleep is null or la.sleep = f_sleep)
  order by 13 desc, p.went_live_at desc
  limit least(greatest(page_size, 1), 50) offset greatest(page_offset, 0);
end;
$$;
revoke execute on function public.discover_roommates(text, int, text, text, text, int, int) from public, anon;
grant execute on function public.discover_roommates(text, int, text, text, text, int, int) to authenticated;

create or replace function public.get_roommate(target uuid)
returns table (
  id uuid, full_name text, age int, gender text, occupation text, neighbourhood text,
  city_slug text, bio text, interests text[], photo_paths text[],
  budget_min int, budget_max int, areas text[], move_in date, room_type text,
  tags text[], score int, i_said_hi boolean, said_hi_to_me boolean, match_id bigint
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or public.is_blocked_between(me, target) then return; end if;
  return query
  select p.id, p.full_name, p.age, p.gender, p.occupation, p.neighbourhood,
         p.city_slug, p.bio, p.interests, p.photo_paths,
         pr.budget_min, pr.budget_max, pr.areas, pr.move_in, pr.room_type,
         coalesce(public.lifestyle_tags(p.id), '{}'), public.match_score(me, p.id),
         exists (select 1 from public.likes l where l.from_user = me and l.to_user = p.id),
         exists (select 1 from public.likes l where l.from_user = p.id and l.to_user = me),
         (select m.id from public.matches m
           where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id))
  from public.profiles p
  left join public.preferences pr on pr.user_id = p.id
  where p.id = target and p.banned_at is null
    and (p.is_live or p.id = me or exists (
      select 1 from public.matches m where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id)));
end;
$$;
revoke execute on function public.get_roommate(uuid) from public, anon;
grant execute on function public.get_roommate(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 10. My matches, with the latest message (Messages list).
-- ─────────────────────────────────────────────────────────────
create or replace function public.my_matches()
returns table (
  match_id bigint, other_id uuid, other_name text, other_photo text,
  score int, matched_at timestamptz,
  last_body text, last_at timestamptz, last_from_me boolean
)
language sql stable security definer set search_path = ''
as $$
  select m.id, o.id, o.full_name, o.photo_paths[1], m.score, m.created_at,
         d.body, d.created_at, d.sender_id = auth.uid()
  from public.matches m
  join public.profiles o on o.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select dm.body, dm.created_at, dm.sender_id from public.direct_messages dm
    where dm.match_id = m.id and not dm.hidden
    order by dm.created_at desc limit 1
  ) d on true
  where auth.uid() in (m.user_a, m.user_b)
    and o.banned_at is null
    and not public.is_blocked_between(m.user_a, m.user_b)
  order by coalesce(d.created_at, m.created_at) desc;
$$;
revoke execute on function public.my_matches() from public, anon;
grant execute on function public.my_matches() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 11. Profile photos (Supabase Storage). Each person writes only to
--     their own folder: profile-photos/<their id>/…
--     Files are readable by link so cards load fast; names are random.
-- ─────────────────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('profile-photos', 'profile-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    drop policy if exists "Upload own profile photos" on storage.objects;
    create policy "Upload own profile photos" on storage.objects for insert to authenticated
      with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
    drop policy if exists "Replace own profile photos" on storage.objects;
    create policy "Replace own profile photos" on storage.objects for update to authenticated
      using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
    drop policy if exists "Delete own profile photos" on storage.objects;
    create policy "Delete own profile photos" on storage.objects for delete to authenticated
      using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;
