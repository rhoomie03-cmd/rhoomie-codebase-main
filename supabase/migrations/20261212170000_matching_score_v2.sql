-- Rhoomie: new roommate match score + "who would you like to live with" filter.
--
-- Run in Supabase → SQL Editor AFTER the launch-ready file. Safe to run more
-- than once. It replaces the move-in weighting file from PR 21: you do NOT need
-- to run that one (if you already did, this simply overwrites it).
--
-- 1. Hard filters on Discover (person not shown at all):
--      same city, overlapping budget (both already in place), and NEW: the
--      flatmate-gender choice ("Anyone" / "Women only" / "Men only") must fit
--      in BOTH directions.
-- 2. Match score out of 100 (no more raw 110 capped at 100):
--      Lifestyle 45   cleanliness 10 · sleep 9 · guests 8 · smoking 6 · food 6
--                     · drinking 3 · pets 3   (same = full, next to = half, far = 0)
--      Budget    20   20 × budget_fit (unchanged formula)
--      Areas     15   share an area 15 · either picked none 10 · else 0
--      Move-in   15   ≤7 days 15 · ≤14 12 · ≤30 8 · ≤62 4 · more 0 · flexible 15
--      Room type  5   same choice, or either says "Either"
--      Same city  0   (Discover already shows only your city)
--    Clash cap: veg/vegan vs non-veg (or vegan vs egg), non-smoker vs smokes
--    indoors, or pet allergy vs pets → the score is capped at 40.
--
-- Scores on Discover and profiles update straight away. Connections that were
-- already made keep the score saved when they were made.

-- ─────────────────────────────────────────────────────────────
-- 1. Does a flatmate-gender choice accept this gender?
-- ─────────────────────────────────────────────────────────────
create or replace function public.gender_fits(pref text, gender text)
returns boolean
language sql immutable set search_path = ''
as $$
  select case coalesce(pref, 'any')
    when 'any'   then true
    when 'women' then gender is not distinct from 'woman'
    when 'men'   then gender is not distinct from 'man'
    else true
  end;
$$;

-- Both people's choices fit each other.
create or replace function public.genders_fit(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.gender_fits((select roommate_gender from public.preferences where user_id = a),
                            (select gender from public.profiles where id = b))
     and public.gender_fits((select roommate_gender from public.preferences where user_id = b),
                            (select gender from public.profiles where id = a));
$$;
revoke execute on function public.genders_fit(uuid, uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. The match score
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
  gap int;
begin
  select * into la from public.lifestyle_answers where user_id = a;
  select * into lb from public.lifestyle_answers where user_id = b;
  select * into pa from public.preferences where user_id = a;
  select * into pb from public.preferences where user_id = b;

  if pa.user_id is not null and pb.user_id is not null then
    -- Budget 20
    pts := pts + 20 * public.budget_fit(a, b);

    -- Areas 15
    pts := pts + case
      when pa.areas && pb.areas then 15
      when cardinality(coalesce(pa.areas, '{}')) = 0 or cardinality(coalesce(pb.areas, '{}')) = 0 then 10
      else 0
    end;

    -- Move-in 15
    if pa.move_in is null or pb.move_in is null then
      pts := pts + 15;
    else
      gap := abs(pa.move_in - pb.move_in);
      pts := pts + case
        when gap <= 7  then 15
        when gap <= 14 then 12
        when gap <= 30 then 8
        when gap <= 62 then 4
        else 0
      end;
    end if;

    -- Room type 5
    if pa.room_type = pb.room_type or 'either' in (pa.room_type, pb.room_type) then
      pts := pts + 5;
    end if;
  end if;

  -- Lifestyle 45
  if la.user_id is not null and lb.user_id is not null then
    pts := pts
      + 10 * public.answer_fit('cleanliness', la.cleanliness, lb.cleanliness)
      +  9 * public.answer_fit('sleep',       la.sleep,       lb.sleep)
      +  8 * public.answer_fit('guests',      la.guests,      lb.guests)
      +  6 * public.answer_fit('smoking',     la.smoking,     lb.smoking)
      +  6 * public.answer_fit('food',        la.food,        lb.food)
      +  3 * public.answer_fit('drinking',    la.drinking,    lb.drinking)
      +  3 * public.answer_fit('pets',        la.pets,        lb.pets);

    -- Dealbreaker clash: food, smoking or pets answers far apart → at most 40.
    if public.answer_fit('food', la.food, lb.food) = 0
       or public.answer_fit('smoking', la.smoking, lb.smoking) = 0
       or public.answer_fit('pets', la.pets, lb.pets) = 0 then
      pts := least(pts, 40);
    end if;
  end if;

  return least(100, greatest(0, round(pts)))::int;
end;
$$;
revoke execute on function public.match_score(uuid, uuid) from public, anon, authenticated;

-- 3. Discover: same as before, plus the flatmate-gender filter both ways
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
  my_gender text;
  my_pref text;
begin
  if me is null then return; end if;
  select p.city_slug, p.gender into my_city, my_gender from public.profiles p where p.id = me;
  select coalesce(pr.areas, '{}'), pr.budget_min, pr.budget_max, pr.roommate_gender
    into my_areas, my_min, my_max, my_pref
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
      -- "Who would you like to live with?" must fit both people.
      and public.gender_fits(my_pref, p.gender)
      and public.gender_fits(pr.roommate_gender, my_gender)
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

-- One roommate's profile. Someone whose flatmate-gender choice doesn't fit
-- (either way) can't be opened from a link either, unless you're already connected.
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
         or (p.is_live and p.deactivated_at is null and public.genders_fit(me, p.id))
         or exists (select 1 from public.matches m where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id)));
end;
$$;
revoke execute on function public.get_roommate(uuid) from public, anon;
grant execute on function public.get_roommate(uuid) to authenticated;
