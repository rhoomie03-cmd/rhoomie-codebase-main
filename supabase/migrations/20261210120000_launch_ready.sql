-- Rhoomie: launch-ready redesign (Figma "Rhoomie Website Functioning").
--
-- Run in Supabase → SQL Editor AFTER the chat profanity file
-- (the last of the earlier setup files). Safe to run more than once.
--
-- What it adds:
--   1. Relationship status on profiles (new required question in step 1).
--   2. Drinking answers: No / Occasionally / Regularly ("Socially" becomes "Regularly").
--   3. Verified = a confirmed phone number. Cards and profiles get a `verified` flag.
--   4. Discover: several choices per filter, plus Relationship status and Pets filters.
--   5. "Why you match" shows the other person's actual answers.
--   6. Notifications (said hi, liked your profile, you're connected) with read state.
--   7. Deactivate / reactivate account.
--   8. Optional selfie check: automatic face match against the profile photos
--      (verify-selfie Edge Function + Amazon Rekognition). A match = "Photo verified".
--   9. Reviews ("Write your experience") and Help & contact messages.

-- ─────────────────────────────────────────────────────────────
-- 1. Relationship status
-- ─────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists relationship_status text
  check (relationship_status in ('single', 'relationship', 'married'));
grant update (relationship_status) on public.profiles to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. Drinking: no · occasionally · regularly
-- ─────────────────────────────────────────────────────────────
alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_drinking_check;
update public.lifestyle_answers set drinking = 'regularly' where drinking = 'socially';
alter table public.lifestyle_answers add constraint lifestyle_answers_drinking_check
  check (drinking in ('no', 'occasionally', 'regularly'));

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
        when 'drinking'    then array['no', 'occasionally', 'regularly']
      end, x)
      - array_position(case question
        when 'sleep'       then array['early', 'late', 'night']
        when 'food'        then array['vegan', 'veg', 'egg', 'non-veg']
        when 'guests'      then array['rarely', 'weekends', 'often']
        when 'cleanliness' then array['very-tidy', 'tidy', 'relaxed']
        when 'smoking'     then array['no', 'outside', 'yes']
        when 'drinking'    then array['no', 'occasionally', 'regularly']
      end, y)) when 0 then 1 when 1 then 0.5 else 0 end
  end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 3. Verified = confirmed phone number. No government ID anywhere.
-- ─────────────────────────────────────────────────────────────
create or replace function public.is_phone_verified(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = target and u.phone_confirmed_at is not null);
$$;
revoke execute on function public.is_phone_verified(uuid) from public, anon, authenticated;

-- Deactivated accounts (section 7) are hidden like paused ones.
alter table public.profiles add column if not exists deactivated_at timestamptz;

-- Step 1 now also needs the relationship status before going live.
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
  if p.full_name is null or p.age is null or p.gender is null or p.city_slug is null
     or p.looking_for is null or p.relationship_status is null then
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
     set is_live = true, went_live_at = coalesce(went_live_at, now()), deactivated_at = null
   where id = me;
end;
$$;
revoke execute on function public.go_live() from public, anon;
grant execute on function public.go_live() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. Discover with multi-choice filters
-- ─────────────────────────────────────────────────────────────
drop function if exists public.discover_roommates(text, text[], text, boolean, boolean, boolean, boolean, text, int, int);
drop function if exists public.discover_roommates(text, text[], text, boolean, boolean, boolean, text[], text[], text, int, int);
create or replace function public.discover_roommates(
  f_gender        text    default null,   -- 'woman' | 'man' (one choice)
  f_areas         text[]  default null,   -- neighbourhoods (any of)
  f_drinking      text    default null,   -- 'no' = doesn't drink · 'occasionally' = no or occasionally (one choice)
  f_early         boolean default false,  -- Lifestyle: early riser
  f_veg           boolean default false,  -- Lifestyle: vegetarian (or vegan)
  f_nonsmoker     boolean default false,  -- Lifestyle: non-smoker
  f_relationship  text[]  default null,   -- 'single' | 'relationship' | 'married' (any of)
  f_pets          text[]  default null,   -- 'has' | 'none' | 'fine' (any of)
  sort_by         text    default 'match',-- 'match' | 'newest' | 'rent' | 'nearest'
  page_size       int     default 30,
  page_offset     int     default 0
)
returns table (
  id uuid, full_name text, age int, gender text, occupation text, neighbourhood text,
  city_slug text, photo_path text, budget_min int, budget_max int, move_in date,
  tags text[], score int, i_said_hi boolean, said_hi_to_me boolean, match_id bigint,
  saved boolean, verified boolean, photo_verified boolean, total bigint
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
           coalesce(p.selfie_status = 'verified', false) as photo_ok,
           (coalesce(pr.areas, '{}') && coalesce(my_areas, '{}')) as near
    from public.profiles p
    left join public.preferences pr on pr.user_id = p.id
    left join public.lifestyle_answers la on la.user_id = p.id
    where p.is_live and p.banned_at is null and p.deactivated_at is null and p.id <> me
      and p.city_slug = my_city
      and not public.is_blocked_between(me, p.id)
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
      and (f_relationship is null or cardinality(f_relationship) = 0 or p.relationship_status = any (f_relationship))
      and (f_pets is null or cardinality(f_pets) = 0
           or ('has' = any (f_pets) and la.pets = 'have')
           or ('none' = any (f_pets) and la.pets in ('none', 'allergic'))
           or ('fine' = any (f_pets) and la.pets in ('love', 'have')))
  )
  select c.id, c.full_name, c.age, c.gender, c.occupation, c.hood,
         c.city_slug, c.photo, c.budget_min, c.budget_max, c.move_in,
         c.tags, c.score,
         exists (select 1 from public.likes l where l.from_user = me and l.to_user = c.id),
         exists (select 1 from public.likes l where l.from_user = c.id and l.to_user = me),
         (select m.id from public.matches m where m.user_a = least(me, c.id) and m.user_b = greatest(me, c.id)),
         exists (select 1 from public.saves s where s.user_id = me and s.saved_id = c.id),
         public.is_phone_verified(c.id),
         c.photo_ok,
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
revoke execute on function public.discover_roommates(text, text[], text, boolean, boolean, boolean, text[], text[], text, int, int) from public, anon;
grant execute on function public.discover_roommates(text, text[], text, boolean, boolean, boolean, text[], text[], text, int, int) to authenticated;

-- One roommate's profile, now with relationship status and the verified flag.
drop function if exists public.get_roommate(uuid);
create or replace function public.get_roommate(target uuid)
returns table (
  id uuid, full_name text, age int, gender text, occupation text, neighbourhood text,
  city_slug text, bio text, interests text[], photo_paths text[],
  budget_min int, budget_max int, areas text[], move_in date, room_type text,
  looking_for text, place_bhk text, place_rent int, place_furnished boolean, place_available date,
  tags text[], score int, i_said_hi boolean, said_hi_to_me boolean, match_id bigint, saved boolean,
  relationship_status text, verified boolean, photo_verified boolean, last_seen_at timestamptz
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
         exists (select 1 from public.saves s where s.user_id = me and s.saved_id = p.id),
         p.relationship_status, public.is_phone_verified(p.id), coalesce(p.selfie_status = 'verified', false),
         p.last_seen_at
  from public.profiles p
  left join public.preferences pr on pr.user_id = p.id
  where p.id = target and p.banned_at is null
    and (p.id = me
         or (p.is_live and p.deactivated_at is null)
         or exists (select 1 from public.matches m where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id)));
end;
$$;
revoke execute on function public.get_roommate(uuid) from public, anon;
grant execute on function public.get_roommate(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 5. "Why you match": every topic, with the other person's own answer.
--    `answer` is their answer code (or "min-max" for budget); the app shows
--    it in words, e.g. "Before 11 pm" or "₹14,000 – ₹18,000".
-- ─────────────────────────────────────────────────────────────
drop function if exists public.match_reasons(uuid);
create or replace function public.match_reasons(target uuid)
returns table (topic text, fit int, note text, good boolean, answer text)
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
  topic := 'Sleep schedule'; fit := round(f * 100); good := f >= 0.5; answer := lb.sleep;
  note := case when f = 1 then case la.sleep when 'early' then 'Both early risers' when 'night' then 'Both night owls' else 'Same bedtime' end
               when f = 0.5 then 'Close enough' else 'Different hours' end;
  return next;

  f := public.answer_fit('food', la.food, lb.food);
  topic := 'Food'; fit := round(f * 100); good := f >= 0.5; answer := lb.food;
  note := case when f = 1 then case la.food when 'veg' then 'Both vegetarian' when 'vegan' then 'Both vegan' when 'egg' then 'Both eggetarian' else 'Both non-veg' end
               when f = 0.5 then 'Close enough' else 'Different kitchens' end;
  return next;

  f := public.answer_fit('cleanliness', la.cleanliness, lb.cleanliness);
  topic := 'Cleanliness'; fit := round(f * 100); good := f >= 0.5; answer := lb.cleanliness;
  note := case when f = 1 then case la.cleanliness when 'very-tidy' then 'Spotless, both' when 'tidy' then 'Tidy enough, both' else 'Relaxed, both' end
               when f = 0.5 then 'Close enough' else 'Different standards' end;
  return next;

  if pa.user_id is not null and pb.user_id is not null then
    f := public.budget_fit(me, target);
    topic := 'Budget'; fit := round(f * 100); good := f > 0; answer := pb.budget_min || '-' || pb.budget_max;
    note := case when f > 0 then 'Overlaps ₹' || round(greatest(pa.budget_min, pb.budget_min) / 1000.0) || 'k – ₹' || round(least(pa.budget_max, pb.budget_max) / 1000.0) || 'k'
                 else 'Budgets don''t overlap' end;
    return next;
  end if;

  f := public.answer_fit('guests', la.guests, lb.guests);
  topic := 'Guests'; fit := round(f * 100); good := f = 1; answer := lb.guests;
  note := case when f = 1 then 'Same comfort level'
               when array_position(array['rarely', 'weekends', 'often'], lb.guests) < array_position(array['rarely', 'weekends', 'often'], la.guests)
                 then pron || ' prefers fewer' else pron || ' likes more' end;
  return next;

  f := public.answer_fit('smoking', la.smoking, lb.smoking);
  topic := 'Smoking'; fit := round(f * 100); good := f >= 0.5; answer := lb.smoking;
  note := case when f = 1 then 'Same' when f = 0.5 then 'Close enough' else 'Different' end;
  return next;

  f := public.answer_fit('drinking', la.drinking, lb.drinking);
  topic := 'Drinking'; fit := round(f * 100); good := f >= 0.5; answer := lb.drinking;
  note := case when f = 1 then 'Same' when f = 0.5 then 'Close enough' else 'Different' end;
  return next;

  f := public.answer_fit('pets', la.pets, lb.pets);
  topic := 'Pets'; fit := round(f * 100); good := f >= 0.5; answer := lb.pets;
  note := case when f = 1 then 'Works for both' when f = 0.5 then 'Close enough' else 'Might clash' end;
  return next;
end;
$$;
revoke execute on function public.match_reasons(uuid) from public, anon;
grant execute on function public.match_reasons(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 6. Notifications: "said hi", "liked your profile" (saved you),
--    "you're connected" (both said hi). Pop-ups use live updates.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  actor_id    uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('hi', 'liked', 'match')),
  match_id    bigint references public.matches (id) on delete cascade,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "See your own notifications" on public.notifications;
create policy "See your own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.notifications to authenticated;
-- No direct writes: rows come from the triggers below, read state from mark_notifications_read().

create or replace function public.notify_on_like()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  m bigint;
begin
  select x.id into m from public.matches x
   where x.user_a = least(new.from_user, new.to_user) and x.user_b = greatest(new.from_user, new.to_user);
  if m is not null then
    -- Both said hi: tell both people they're connected.
    insert into public.notifications (user_id, actor_id, kind, match_id)
    values (new.to_user, new.from_user, 'match', m), (new.from_user, new.to_user, 'match', m);
  else
    insert into public.notifications (user_id, actor_id, kind) values (new.to_user, new.from_user, 'hi');
  end if;
  return new;
end;
$$;
-- Runs after the trigger that makes the match ("likes_make_match" sorts first).
drop trigger if exists likes_notify on public.likes;
create trigger likes_notify
  after insert on public.likes
  for each row execute function public.notify_on_like();

create or replace function public.notify_on_save()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- One "liked your profile" per person per day, so un-save/re-save doesn't spam.
  if not exists (select 1 from public.notifications n
                  where n.user_id = new.saved_id and n.actor_id = new.user_id and n.kind = 'liked'
                    and n.created_at > now() - interval '1 day')
     and public.is_live_member(new.user_id) then
    insert into public.notifications (user_id, actor_id, kind) values (new.saved_id, new.user_id, 'liked');
  end if;
  return new;
end;
$$;
drop trigger if exists saves_notify on public.saves;
create trigger saves_notify
  after insert on public.saves
  for each row execute function public.notify_on_save();

create or replace function public.my_notifications()
returns table (
  id bigint, kind text, created_at timestamptz, read_at timestamptz, match_id bigint,
  actor_id uuid, actor_name text, actor_photo text, actor_occupation text, actor_neighbourhood text,
  score int, i_said_hi boolean
)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.kind, n.created_at, n.read_at,
         coalesce(n.match_id, (select m.id from public.matches m
                                where m.user_a = least(auth.uid(), n.actor_id) and m.user_b = greatest(auth.uid(), n.actor_id))),
         a.id, a.full_name, a.photo_paths[1], a.occupation, a.neighbourhood,
         public.match_score(auth.uid(), a.id),
         exists (select 1 from public.likes l where l.from_user = auth.uid() and l.to_user = a.id)
  from public.notifications n
  join public.profiles a on a.id = n.actor_id
  where n.user_id = auth.uid() and a.banned_at is null
    and not public.is_blocked_between(auth.uid(), a.id)
  order by n.created_at desc
  limit 50;
$$;
revoke execute on function public.my_notifications() from public, anon;
grant execute on function public.my_notifications() to authenticated;

create or replace function public.mark_notifications_read(ids bigint[] default null)
returns void
language sql security definer set search_path = ''
as $$
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (ids is null or id = any (ids));
$$;
revoke execute on function public.mark_notifications_read(bigint[]) from public, anon;
grant execute on function public.mark_notifications_read(bigint[]) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 7. Deactivate (pause) and reactivate an account
-- ─────────────────────────────────────────────────────────────
create or replace function public.deactivate_account()
returns void
language sql security definer set search_path = ''
as $$
  update public.profiles set deactivated_at = now(), is_live = false where id = auth.uid();
$$;
revoke execute on function public.deactivate_account() from public, anon;
grant execute on function public.deactivate_account() to authenticated;

create or replace function public.reactivate_account()
returns void
language sql security definer set search_path = ''
as $$
  -- Back in Discover only if the profile had gone live before.
  update public.profiles
     set deactivated_at = null, is_live = (went_live_at is not null and banned_at is null)
   where id = auth.uid();
$$;
revoke execute on function public.reactivate_account() from public, anon;
grant execute on function public.reactivate_account() to authenticated;

-- The app reads its own deactivated_at / relationship_status through the own-row policy.

-- ─────────────────────────────────────────────────────────────
-- 8. Optional selfie check. The selfie goes to a private bucket only the
--    owner can upload to and only admins can open. It is never shown on a profile.
--    The verify-selfie Edge Function compares it with the profile photos
--    (Amazon Rekognition), writes the result here with the service role, and
--    deletes the selfie. A match shows a "Photo verified" badge.
-- ─────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists selfie_status text
  check (selfie_status in ('pending', 'verified', 'rejected'));
alter table public.profiles add column if not exists selfie_submitted_at timestamptz;
alter table public.profiles add column if not exists photo_verified_at timestamptz;
alter table public.profiles add column if not exists selfie_similarity real;
-- Cost guard for the face check: at most 5 tries in 24 hours per member.
alter table public.profiles add column if not exists selfie_attempts int not null default 0;
alter table public.profiles add column if not exists selfie_window_start timestamptz;

-- Changing profile photos drops the badge: the new photos haven't been checked.
create or replace function public.reset_photo_verified()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Removing photos keeps the badge; adding or swapping one drops it.
  if old.selfie_status = 'verified'
     and not (coalesce(new.photo_paths, '{}') <@ coalesce(old.photo_paths, '{}')) then
    new.selfie_status := null;
    new.photo_verified_at := null;
    new.selfie_similarity := null;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_reset_photo_verified on public.profiles;
create trigger profiles_reset_photo_verified before update of photo_paths on public.profiles
  for each row execute function public.reset_photo_verified();

create or replace function public.submit_selfie()
returns void
language sql security definer set search_path = ''
as $$
  update public.profiles set selfie_status = 'pending', selfie_submitted_at = now()
   where id = auth.uid() and coalesce(selfie_status, '') <> 'verified';
$$;
revoke execute on function public.submit_selfie() from public, anon;
grant execute on function public.submit_selfie() to authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('selfie-checks', 'selfie-checks', false, 2097152, array['image/jpeg'])
    on conflict (id) do update set public = false;

    drop policy if exists "Upload own selfie check" on storage.objects;
    create policy "Upload own selfie check" on storage.objects for insert to authenticated
      with check (bucket_id = 'selfie-checks' and (storage.foldername(name))[1] = (select auth.uid())::text);
    drop policy if exists "Admins view selfie checks" on storage.objects;
    create policy "Admins view selfie checks" on storage.objects for select to authenticated
      using (bucket_id = 'selfie-checks' and public.is_admin());
    drop policy if exists "Delete own selfie check" on storage.objects;
    create policy "Delete own selfie check" on storage.objects for delete to authenticated
      using (bucket_id = 'selfie-checks' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 9a. Reviews ("Share your experience"). Only logged-in members with a
--     confirmed phone can post; the team approves before anything is shown.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.reviews (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  body        text not null check (char_length(body) between 10 and 500),
  highlights  text[] not null default '{}' check (cardinality(highlights) <= 4),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now()
);
alter table public.reviews enable row level security;
drop policy if exists "Verified members post reviews as themselves" on public.reviews;
create policy "Verified members post reviews as themselves"
  on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_phone_verified((select auth.uid())));
drop policy if exists "See your own reviews (admins see all)" on public.reviews;
create policy "See your own reviews (admins see all)"
  on public.reviews for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
grant select on public.reviews to authenticated;
grant insert (rating, body, highlights) on public.reviews to authenticated;
-- The insert policy calls this as the member.
grant execute on function public.is_phone_verified(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 9b. Help & contact messages. Anyone can write; only admins can read.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.support_messages (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references public.profiles (id) on delete set null,
  name        text not null check (char_length(name) between 1 and 80),
  email       text not null check (char_length(email) between 3 and 120),
  topic       text not null check (topic in ('account', 'safety', 'bug', 'other')),
  message     text not null check (char_length(message) between 5 and 2000),
  created_at  timestamptz not null default now()
);
alter table public.support_messages enable row level security;
drop policy if exists "Anyone can send a support message" on public.support_messages;
create policy "Anyone can send a support message"
  on public.support_messages for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
drop policy if exists "Admins read support messages" on public.support_messages;
create policy "Admins read support messages"
  on public.support_messages for select to authenticated
  using (public.is_admin());
grant insert (name, email, topic, message) on public.support_messages to anon, authenticated;
grant select on public.support_messages to authenticated;

-- Simple flood guard: at most 5 messages per 10 minutes from the same email.
create or replace function public.support_messages_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  if (select count(*) from public.support_messages s
       where lower(s.email) = lower(new.email) and s.created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Too many messages. Please try again in a few minutes.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists support_messages_guard on public.support_messages;
create trigger support_messages_guard
  before insert on public.support_messages
  for each row execute function public.support_messages_guard();
