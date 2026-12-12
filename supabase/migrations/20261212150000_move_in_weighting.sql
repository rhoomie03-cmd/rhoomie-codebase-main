-- Rhoomie: give the move-in date more weight in the match score.
--
-- Run in Supabase → SQL Editor AFTER the launch-ready file
-- (the last of the earlier setup files). Safe to run more than once.
--
-- Move-in points (gap between the two members' move-in dates):
--   within 7 days            20
--   8 to 14 days             15
--   15 to 30 days            10
--   31 days to 2 months       5   (2 months = 62 days, as before)
--   more than 2 months        0
-- A member with no move-in date ("Flexible") still gets full move-in points.
--
-- Other weights are unchanged: budget 25, lifestyle 50, areas 10, same city 5.
-- That adds up to 110, so a very close pair can lose up to 10 points to the
-- existing cap of 100.
--
-- Scores on Discover and profiles update straight away. Connections that were
-- already made keep the score saved when they were made.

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
    pts := pts + 25 * public.budget_fit(a, b);
    if pa.areas && pb.areas then pts := pts + 10; end if;

    if pa.move_in is null or pb.move_in is null then
      pts := pts + 20;
    else
      gap := abs(pa.move_in - pb.move_in);
      pts := pts + case
        when gap <= 7  then 20
        when gap <= 14 then 15
        when gap <= 30 then 10
        when gap <= 62 then 5
        else 0
      end;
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
