-- Rhoomie: add a "Don't have pets" answer to the Pets question (profile step 2).
--
-- Run in Supabase → SQL Editor AFTER the roommate matching file. Safe to run more than once.
-- (If you set up roommate matching fresh from the updated file, this is already included.)

alter table public.lifestyle_answers drop constraint if exists lifestyle_answers_pets_check;
alter table public.lifestyle_answers add constraint lifestyle_answers_pets_check
  check (pets in ('love', 'allergic', 'have', 'none'));

-- How close two answers are, now knowing about "none" for pets.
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
