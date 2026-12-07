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
-- "I'm looking for": a room in someone's flat, or a roommate for my flat.
alter table public.profiles add column if not exists looking_for   text check (looking_for in ('room', 'roommate'));
-- "Her place" card (only for people offering a room). Never an exact address.
alter table public.profiles add column if not exists place_bhk       text check (char_length(place_bhk) <= 20);
alter table public.profiles add column if not exists place_rent      int  check (place_rent between 1000 and 500000);
alter table public.profiles add column if not exists place_furnished boolean;
alter table public.profiles add column if not exists place_available date;
-- For "Welcome back": what changed since your last visit.
alter table public.profiles add column if not exists last_seen_at    timestamptz;

grant update (age, gender, occupation, neighbourhood, bio, interests, photo_paths,
              looking_for, place_bhk, place_rent, place_furnished, place_available)
  on public.profiles to authenticated;
-- is_live is set only through go_live() below, so a half-filled profile can't appear in Discover.

-- ─────────────────────────────────────────────────────────────
-- 2. Lifestyle answers (step 2). Only the owner can read them.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.lifestyle_answers (
  user_id     uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  sleep       text not null,
  food        text not null,
  guests      text not null,
  cleanliness text not null,
  smoking     text not null,
  drinking    text not null,
  pets        text not null,
  updated_at  timestamptz not null default now()
);

-- Answer options exactly as on the Figma "Profile 2 · Lifestyle" screen.
-- (Re-applied every run, so older answers from an earlier version get mapped across.)
do $$
begin
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_sleep_check;
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_food_check;
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_guests_check;
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_cleanliness_check;
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_smoking_check;
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_drinking_check;
  alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_pets_check;

  update public.lifestyle_answers set sleep = 'late' where sleep = 'flexible';
  update public.lifestyle_answers set guests = 'weekends' where guests = 'sometimes';
  update public.lifestyle_answers set drinking = case drinking when 'socially' then 'occasionally' when 'yes' then 'socially' else drinking end
   where drinking in ('socially', 'yes');
  update public.lifestyle_answers set pets = case pets when 'ok' then 'love' when 'no' then 'allergic' else pets end
   where pets in ('ok', 'no');

  alter table public.lifestyle_answers add constraint lifestyle_answers_sleep_check       check (sleep in ('early', 'late', 'night'));            -- before 11 pm · 11 pm–1 am · after 1 am
  alter table public.lifestyle_answers add constraint lifestyle_answers_food_check        check (food in ('veg', 'egg', 'non-veg', 'vegan'));
  alter table public.lifestyle_answers add constraint lifestyle_answers_guests_check      check (guests in ('rarely', 'weekends', 'often'));
  alter table public.lifestyle_answers add constraint lifestyle_answers_cleanliness_check check (cleanliness in ('very-tidy', 'tidy', 'relaxed'));  -- spotless · tidy enough · relaxed
  alter table public.lifestyle_answers add constraint lifestyle_answers_smoking_check     check (smoking in ('no', 'outside', 'yes'));
  alter table public.lifestyle_answers add constraint lifestyle_answers_drinking_check    check (drinking in ('no', 'occasionally', 'socially'));
  alter table public.lifestyle_answers add constraint lifestyle_answers_pets_check        check (pets in ('love', 'allergic', 'have', 'none'));
end $$;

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

-- How close two answers are: 1 = same, 0.5 = next to each other, 0 = far apart.
create or replace function public.answer_fit(question text, x text, y text)
returns numeric
language sql immutable set search_path = ''
as $$
  select case
    when x is null or y is null then 0
    when x = y then 1
    -- Pets: allergic clashes with anyone who loves or has pets; "no pets" fits allergic, half-fits "have one".
    when question = 'pets' then case
      when 'allergic' in (x, y) and 'none' in (x, y) then 1
      when 'allergic' in (x, y) then 0
      when 'none' in (x, y) and 'have' in (x, y) then 0.5
      else 1 end
    else case abs(
      array_position(case question
        when 'sleep'       then array['early', 'late', 'night']
        when 'food'        then array['vegan', 'veg', 'egg', 'non-veg']
        when 'guests'      then array['rarely', 'weekends', 'often']
        when 'cleanliness' then array['very-tidy', 'tidy', 'relaxed']
        when 'smoking'     then array['no', 'outside', 'yes']
        when 'drinking'    then array['no', 'occasionally', 'socially']
      end, x)
      - array_position(case question
        when 'sleep'       then array['early', 'late', 'night']
        when 'food'        then array['vegan', 'veg', 'egg', 'non-veg']
        when 'guests'      then array['rarely', 'weekends', 'often']
        when 'cleanliness' then array['very-tidy', 'tidy', 'relaxed']
        when 'smoking'     then array['no', 'outside', 'yes']
        when 'drinking'    then array['no', 'occasionally', 'socially']
      end, y)) when 0 then 1 when 1 then 0.5 else 0 end
  end;
$$;

create or replace function public.budget_fit(a uuid, b uuid)
returns numeric
language sql stable security definer set search_path = ''
as $$
  select case
    when pa.user_id is null or pb.user_id is null then 0
    when least(pa.budget_max, pb.budget_max) < greatest(pa.budget_min, pb.budget_min) then 0
    else least(1, (least(pa.budget_max, pb.budget_max) - greatest(pa.budget_min, pb.budget_min) + 1000)::numeric
                  / greatest(least(pa.budget_max - pa.budget_min, pb.budget_max - pb.budget_min), 1000))
  end
  from (select 1) one
  left join public.preferences pa on pa.user_id = a
  left join public.preferences pb on pb.user_id = b;
$$;
revoke execute on function public.budget_fit(uuid, uuid) from public, anon, authenticated;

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
begin
  select * into la from public.lifestyle_answers where user_id = a;
  select * into lb from public.lifestyle_answers where user_id = b;
  select * into pa from public.preferences where user_id = a;
  select * into pb from public.preferences where user_id = b;

  if pa.user_id is not null and pb.user_id is not null then
    pts := pts + 25 * public.budget_fit(a, b);
    if pa.areas && pb.areas then pts := pts + 10; end if;
    if pa.move_in is null or pb.move_in is null or abs(pa.move_in - pb.move_in) <= 31 then
      pts := pts + 10;
    elsif abs(pa.move_in - pb.move_in) <= 62 then
      pts := pts + 5;
    end if;
  end if;

  if la.user_id is not null and lb.user_id is not null then
    pts := pts + 50.0 / 7 * (
        public.answer_fit('sleep', la.sleep, lb.sleep)
      + public.answer_fit('food', la.food, lb.food)
      + public.answer_fit('guests', la.guests, lb.guests)
      + public.answer_fit('cleanliness', la.cleanliness, lb.cleanliness)
      + public.answer_fit('smoking', la.smoking, lb.smoking)
      + public.answer_fit('drinking', la.drinking, lb.drinking)
      + public.answer_fit('pets', la.pets, lb.pets));
  end if;

  if (select city_slug from public.profiles where id = a) = (select city_slug from public.profiles where id = b) then
    pts := pts + 5;
  end if;

  return least(100, greatest(0, round(pts)))::int;
end;
$$;
revoke execute on function public.match_score(uuid, uuid) from public, anon, authenticated;

-- Friendly tags for a card ("Early riser", "Vegetarian", "Non-smoker"…), as on Figma Discover.
create or replace function public.lifestyle_tags(target uuid)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select array_remove(array[
    case l.sleep when 'early' then 'Early riser' when 'night' then 'Night owl' end,
    case l.food when 'veg' then 'Vegetarian' when 'vegan' then 'Vegan' when 'egg' then 'Eggetarian' when 'non-veg' then 'Non-veg' end,
    case l.smoking when 'no' then 'Non-smoker' when 'outside' then 'Smokes outside' end,
    case l.cleanliness when 'very-tidy' then 'Spotless' when 'tidy' then 'Tidy' end,
    case l.pets when 'have' then 'Has a pet' when 'love' then 'Pet friendly' end,
    case l.guests when 'rarely' then 'Quiet home' when 'weekends' then 'Weekend guests' when 'often' then 'Social' end
  ], null)
  from public.lifestyle_answers l where l.user_id = target;
$$;
revoke execute on function public.lifestyle_tags(uuid) from public, anon, authenticated;

-- "Why you match" (Figma Roommate profile): one bar per topic with a short note.
-- Notes never reveal the other person's exact answer beyond what their tags already show.
create or replace function public.match_reasons(target uuid)
returns table (topic text, fit int, note text, good boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  la public.lifestyle_answers;
  lb public.lifestyle_answers;
  pa public.preferences;
  pb public.preferences;
  f numeric;
  pron text;
begin
  if me is null or me = target or public.is_blocked_between(me, target) then return; end if;
  select * into la from public.lifestyle_answers where user_id = me;
  select * into lb from public.lifestyle_answers where user_id = target;
  select * into pa from public.preferences where user_id = me;
  select * into pb from public.preferences where user_id = target;
  if la.user_id is null or lb.user_id is null then return; end if;
  select case gender when 'woman' then 'She' when 'man' then 'He' else 'They' end into pron
    from public.profiles where id = target;

  f := public.answer_fit('sleep', la.sleep, lb.sleep);
  topic := 'Sleep schedule'; fit := round(f * 100); good := f >= 0.5;
  note := case when f = 1 then case la.sleep when 'early' then 'Both early risers' when 'night' then 'Both night owls' else 'Same bedtime' end
               when f = 0.5 then 'Close enough' else 'Different hours' end;
  return next;

  f := public.answer_fit('food', la.food, lb.food);
  topic := 'Food'; fit := round(f * 100); good := f >= 0.5;
  note := case when f = 1 then case la.food when 'veg' then 'Both vegetarian' when 'vegan' then 'Both vegan' when 'egg' then 'Both eggetarian' else 'Both non-veg' end
               when f = 0.5 then 'Close enough' else 'Different kitchens' end;
  return next;

  f := public.answer_fit('cleanliness', la.cleanliness, lb.cleanliness);
  topic := 'Cleanliness'; fit := round(f * 100); good := f >= 0.5;
  note := case when f = 1 then case la.cleanliness when 'very-tidy' then 'Spotless, both' when 'tidy' then 'Tidy enough, both' else 'Relaxed, both' end
               when f = 0.5 then 'Close enough' else 'Different standards' end;
  return next;

  f := public.budget_fit(me, target);
  topic := 'Budget'; fit := round(f * 100); good := f > 0;
  note := case when f > 0 then 'Overlaps ₹' || round(greatest(pa.budget_min, pb.budget_min) / 1000.0) || 'k – ₹' || round(least(pa.budget_max, pb.budget_max) / 1000.0) || 'k'
               else 'Budgets don''t overlap' end;
  return next;

  f := public.answer_fit('guests', la.guests, lb.guests);
  topic := 'Guests'; fit := round(f * 100); good := f = 1;
  note := case when f = 1 then 'Same comfort level'
               when array_position(array['rarely', 'weekends', 'often'], lb.guests) < array_position(array['rarely', 'weekends', 'often'], la.guests)
                 then pron || ' prefers fewer' else pron || ' likes more' end;
  return next;
end;
$$;
revoke execute on function public.match_reasons(uuid) from public, anon;
grant execute on function public.match_reasons(uuid) to authenticated;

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
  if p.full_name is null or p.age is null or p.gender is null or p.city_slug is null or p.looking_for is null then
    raise exception 'Finish step 1 (Basics) first.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.lifestyle_answers where user_id = me) then
    raise exception 'Finish step 2 (Lifestyle) first.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.preferences where user_id = me) then
    raise exception 'Finish step 3 (Budget & area) first.' using errcode = 'P0001';
  end if;
  if cardinality(p.photo_paths) < 2 or coalesce(char_length(btrim(p.bio)), 0) < 10 then
    raise exception 'Add at least two photos and a short bio.' using errcode = 'P0001';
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
-- 9. Saved profiles (the heart on Discover, "Save" on a profile,
--    and the "Saved" tab on Matches). Private to the person saving.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.saves (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  saved_id    uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, saved_id),
  check (user_id <> saved_id)
);
alter table public.saves enable row level security;
drop policy if exists "Own saves only" on public.saves;
create policy "Own saves only"
  on public.saves for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, delete on public.saves to authenticated;

-- Read receipts for 1:1 chats ("Seen", unread badges).
create table if not exists public.match_reads (
  match_id      bigint not null references public.matches (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  last_read_at  timestamptz not null default now(),
  primary key (match_id, user_id)
);
alter table public.match_reads enable row level security;
drop policy if exists "Members of a chat see its read receipts" on public.match_reads;
create policy "Members of a chat see its read receipts"
  on public.match_reads for select to authenticated
  using (public.is_match_member(match_id));
grant select on public.match_reads to authenticated;

create or replace function public.mark_match_read(m bigint)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.match_reads (match_id, user_id, last_read_at)
  select m, auth.uid(), now() where public.is_match_member(m)
  on conflict (match_id, user_id) do update set last_read_at = now();
$$;
revoke execute on function public.mark_match_read(bigint) from public, anon;
grant execute on function public.mark_match_read(bigint) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 10. Discover (Figma "Discover", "Filters", "Sort"), one roommate's
--     card (Figma "Roommate profile"), Matches and Messages lists.
-- ─────────────────────────────────────────────────────────────
drop function if exists public.discover_roommates(text, int, text, text, text, int, int);
drop function if exists public.discover_roommates(text, text[], text, boolean, boolean, boolean, boolean, text, int, int);
create or replace function public.discover_roommates(
  f_gender     text    default null,   -- 'woman' | 'man'
  f_areas      text[]  default null,   -- neighbourhoods; matches someone's area or preferred areas
  f_drinking   text    default null,   -- 'no' = doesn't drink · 'occasionally' = no or occasionally
  f_early      boolean default false,  -- early riser
  f_veg        boolean default false,  -- vegetarian (or vegan)
  f_nonsmoker  boolean default false,
  f_pets       boolean default false,  -- pet friendly (loves or has pets)
  sort_by      text    default 'match',-- 'match' | 'newest' | 'rent' | 'nearest'
  page_size    int     default 30,
  page_offset  int     default 0
)
returns table (
  id uuid, full_name text, age int, gender text, occupation text, neighbourhood text,
  city_slug text, photo_path text, budget_min int, budget_max int, move_in date,
  tags text[], score int, i_said_hi boolean, said_hi_to_me boolean, match_id bigint,
  saved boolean, total bigint
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_city text;
  my_areas text[];
  my_min int;
  my_max int;
begin
  if me is null then return; end if;
  select p.city_slug into my_city from public.profiles p where p.id = me;
  select coalesce(pr.areas, '{}'), pr.budget_min, pr.budget_max into my_areas, my_min, my_max
    from public.preferences pr where pr.user_id = me;

  return query
  with c as (
    select p.id, p.full_name, p.age, p.gender, p.occupation,
           coalesce(p.neighbourhood, pr.areas[1]) as hood,
           p.city_slug, p.photo_paths[1] as photo, pr.budget_min, pr.budget_max, pr.move_in,
           coalesce(public.lifestyle_tags(p.id), '{}') as tags,
           public.match_score(me, p.id) as score,
           p.went_live_at,
           (coalesce(pr.areas, '{}') && coalesce(my_areas, '{}')) as near
    from public.profiles p
    left join public.preferences pr on pr.user_id = p.id
    left join public.lifestyle_answers la on la.user_id = p.id
    where p.is_live and p.banned_at is null and p.id <> me
      and p.city_slug = my_city
      and not public.is_blocked_between(me, p.id)
      -- Figma: "We'll only show people whose budget overlaps with yours."
      and (my_min is null or pr.user_id is null or (pr.budget_min <= my_max and pr.budget_max >= my_min))
      and (f_gender is null or p.gender = f_gender)
      and (f_areas is null or cardinality(f_areas) = 0
           or p.neighbourhood = any (f_areas) or coalesce(pr.areas, '{}') && f_areas)
      and (f_drinking is null
           or (f_drinking = 'no' and la.drinking = 'no')
           or (f_drinking = 'occasionally' and la.drinking in ('no', 'occasionally')))
      and (not f_early or la.sleep = 'early')
      and (not f_veg or la.food in ('veg', 'vegan'))
      and (not f_nonsmoker or la.smoking = 'no')
      and (not f_pets or la.pets in ('love', 'have'))
  )
  select c.id, c.full_name, c.age, c.gender, c.occupation, c.hood,
         c.city_slug, c.photo, c.budget_min, c.budget_max, c.move_in,
         c.tags, c.score,
         exists (select 1 from public.likes l where l.from_user = me and l.to_user = c.id),
         exists (select 1 from public.likes l where l.from_user = c.id and l.to_user = me),
         (select m.id from public.matches m where m.user_a = least(me, c.id) and m.user_b = greatest(me, c.id)),
         exists (select 1 from public.saves s where s.user_id = me and s.saved_id = c.id),
         count(*) over ()
  from c
  order by
    case when sort_by = 'newest' then extract(epoch from c.went_live_at) end desc nulls last,
    case when sort_by = 'rent' then c.budget_min end asc nulls last,
    case when sort_by = 'nearest' then c.near end desc,
    c.score desc, c.went_live_at desc
  limit least(greatest(page_size, 1), 50) offset greatest(page_offset, 0);
end;
$$;
revoke execute on function public.discover_roommates(text, text[], text, boolean, boolean, boolean, boolean, text, int, int) from public, anon;
grant execute on function public.discover_roommates(text, text[], text, boolean, boolean, boolean, boolean, text, int, int) to authenticated;

drop function if exists public.get_roommate(uuid);
create or replace function public.get_roommate(target uuid)
returns table (
  id uuid, full_name text, age int, gender text, occupation text, neighbourhood text,
  city_slug text, bio text, interests text[], photo_paths text[],
  budget_min int, budget_max int, areas text[], move_in date, room_type text,
  looking_for text, place_bhk text, place_rent int, place_furnished boolean, place_available date,
  tags text[], score int, i_said_hi boolean, said_hi_to_me boolean, match_id bigint, saved boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or public.is_blocked_between(me, target) then return; end if;
  return query
  select p.id, p.full_name, p.age, p.gender, p.occupation, coalesce(p.neighbourhood, pr.areas[1]),
         p.city_slug, p.bio, p.interests, p.photo_paths,
         pr.budget_min, pr.budget_max, pr.areas, pr.move_in, pr.room_type,
         p.looking_for, p.place_bhk, p.place_rent, p.place_furnished, p.place_available,
         coalesce(public.lifestyle_tags(p.id), '{}'), public.match_score(me, p.id),
         exists (select 1 from public.likes l where l.from_user = me and l.to_user = p.id),
         exists (select 1 from public.likes l where l.from_user = p.id and l.to_user = me),
         (select m.id from public.matches m
           where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id)),
         exists (select 1 from public.saves s where s.user_id = me and s.saved_id = p.id)
  from public.profiles p
  left join public.preferences pr on pr.user_id = p.id
  where p.id = target and p.banned_at is null
    and (p.is_live or p.id = me or exists (
      select 1 from public.matches m where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id)));
end;
$$;
revoke execute on function public.get_roommate(uuid) from public, anon;
grant execute on function public.get_roommate(uuid) to authenticated;

-- My matches for the Matches page and Messages list.
-- Figma rule: matches expire after 14 days without a message.
drop function if exists public.my_matches();
create or replace function public.my_matches()
returns table (
  match_id bigint, other_id uuid, other_name text, other_age int, other_photo text,
  score int, matched_at timestamptz,
  last_body text, last_at timestamptz, last_from_me boolean,
  unread int, other_read_at timestamptz, saved boolean
)
language sql stable security definer set search_path = ''
as $$
  select m.id, o.id, o.full_name, o.age, o.photo_paths[1], m.score, m.created_at,
         d.body, d.created_at, d.sender_id = auth.uid(),
         (select count(*)::int from public.direct_messages x
           where x.match_id = m.id and not x.hidden and x.sender_id <> auth.uid()
             and x.created_at > coalesce(mine.last_read_at, '-infinity')),
         theirs.last_read_at,
         exists (select 1 from public.saves s where s.user_id = auth.uid() and s.saved_id = o.id)
  from public.matches m
  join public.profiles o on o.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join public.match_reads mine on mine.match_id = m.id and mine.user_id = auth.uid()
  left join public.match_reads theirs on theirs.match_id = m.id and theirs.user_id = o.id
  left join lateral (
    select dm.body, dm.created_at, dm.sender_id from public.direct_messages dm
    where dm.match_id = m.id and not dm.hidden
    order by dm.created_at desc limit 1
  ) d on true
  where auth.uid() in (m.user_a, m.user_b)
    and o.banned_at is null
    and not public.is_blocked_between(m.user_a, m.user_b)
    and (d.created_at is not null or m.created_at > now() - interval '14 days')
  order by coalesce(d.created_at, m.created_at) desc;
$$;
revoke execute on function public.my_matches() from public, anon;
grant execute on function public.my_matches() to authenticated;

-- Saved profiles that aren't matches yet (Matches → Saved).
create or replace function public.my_saved()
returns table (id uuid, full_name text, age int, photo_path text, occupation text, neighbourhood text, score int, saved_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.full_name, p.age, p.photo_paths[1], p.occupation, p.neighbourhood,
         public.match_score(auth.uid(), p.id), s.created_at
  from public.saves s
  join public.profiles p on p.id = s.saved_id
  where s.user_id = auth.uid() and p.is_live and p.banned_at is null
    and not public.is_blocked_between(auth.uid(), p.id)
  order by s.created_at desc;
$$;
revoke execute on function public.my_saved() from public, anon;
grant execute on function public.my_saved() to authenticated;

-- "Welcome back" numbers since the last visit, then remember this visit.
create or replace function public.welcome_stats()
returns table (since timestamptz, new_matches int, unread int, unread_from text, new_people int)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  last timestamptz;
  city text;
begin
  if me is null then return; end if;
  select p.last_seen_at, p.city_slug into last, city from public.profiles p where p.id = me;
  since := last;
  select count(*) into new_matches from public.matches m
   where me in (m.user_a, m.user_b) and m.created_at > coalesce(last, '-infinity');
  select coalesce(sum(x.unread), 0), (array_agg(x.other_name order by x.last_at desc) filter (where x.unread > 0))[1]
    into unread, unread_from
    from public.my_matches() x;
  select count(*) into new_people from public.profiles p
   where p.is_live and p.city_slug = city and p.id <> me and p.banned_at is null
     and p.went_live_at > coalesce(last, now() - interval '7 days');
  update public.profiles set last_seen_at = now() where id = me;
  return next;
end;
$$;
revoke execute on function public.welcome_stats() from public, anon;
grant execute on function public.welcome_stats() to authenticated;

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
