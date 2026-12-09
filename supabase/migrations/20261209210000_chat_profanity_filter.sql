-- Rhoomie: stop swear words and slurs in city chat rooms AND 1:1 messages (English, Hindi and Hinglish).
--
-- Run in Supabase → SQL Editor AFTER the blocked profiles file. Safe to run more than once.
--
-- How it works:
--   * public.blocked_words holds the list. Each word is either:
--       'word'     → only blocks the whole word ("gand" blocks "gand", not "Gandhi")
--       'anywhere' → also blocks it inside a longer word ("chutiya" in "chutiyapa")
--   * Before a city room message or a 1:1 message is saved, public.has_profanity() checks it. It lower-cases
--     the text, undoes common disguises (f*ck → 0/1/3/4/5/@/$ swaps, fuuuuck → fuck,
--     ड़ → ड, गाँड → गांड), splits it into words and compares each word with the list.
--   * A message that fails is refused with "Please keep it clean…", and the app
--     shows that to the sender. Nothing is saved.
--
-- To add a word later (SQL Editor):
--   insert into public.blocked_words (word, match) values ('newword', 'word') on conflict do nothing;
-- To remove one:
--   delete from public.blocked_words where word = 'newword';

create table if not exists public.blocked_words (
  word  text primary key check (word = lower(word) and length(word) between 2 and 40),
  match text not null default 'word' check (match in ('word', 'anywhere'))
);

-- Only the database (and the SQL Editor) can read or change the list.
alter table public.blocked_words enable row level security;
revoke all on public.blocked_words from public, anon, authenticated;

-- Fold Devanagari spelling variants: drop the nukta (ड़ → ड), chandrabindu → anusvara (गाँड → गांड).
create or replace function public.profanity_fold(t text)
returns text
language sql immutable set search_path = ''
as $$
  select translate(t, U&'\093C\0901', U&'\0902');
$$;

-- ...and squash repeated letters ("fuuuck" → "fuck").
create or replace function public.profanity_squash(t text)
returns text
language sql immutable set search_path = ''
as $$
  select regexp_replace(public.profanity_fold(t), '(.)\1+', '\1', 'g');
$$;

create or replace function public.has_profanity(body text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  with tokens as (
    select tok, public.profanity_squash(tok) as sq
    from regexp_split_to_table(
      -- leetspeak: 0→o 1→i 3→e 4→a 5→s 7→t @→a $→s
      translate(lower(coalesce(body, '')), '013457@$', 'oieastas'),
      -- anything that isn't a letter (Devanagari full stops । ॥ included) splits words
      -- (* stays inside a word so "f*ck" can be matched below)
      U&'[^a-z*\0900-\0963\0966-\097F]+'
    ) as tok
    where tok ~ U&'[a-z\0900-\097F]'
  )
  select exists (
    select 1
    from tokens t
    join public.blocked_words w
      on (w.match = 'word'
            and (t.tok = w.word
                 -- "gaaand", "bcccc": same word with letters repeated
                 or (t.sq = public.profanity_squash(w.word)
                     and length(public.profanity_fold(t.tok)) >= length(public.profanity_fold(w.word)))))
      or (w.match = 'anywhere'
            and position(public.profanity_squash(w.word) in t.sq) > 0)
      -- starred-out letters: "f*ck", "b**ch", "ch*tiya" (needs at least 2 real letters)
      or (t.tok like '%*%'
            and length(regexp_replace(t.tok, '\*', '', 'g')) >= 2
            and w.word like replace(t.tok, '*', '_'))
  );
$$;

revoke execute on function public.has_profanity(text) from public, anon, authenticated;

create or replace function public.chat_messages_profanity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.has_profanity(new.body) then
    raise exception 'Please keep it clean. That message has words that aren''t allowed on Rhoomie.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists chat_messages_profanity on public.chat_messages;
create trigger chat_messages_profanity
  before insert on public.chat_messages
  for each row execute function public.chat_messages_profanity();

-- Same check for 1:1 messages between matches.
drop trigger if exists direct_messages_profanity on public.direct_messages;
create trigger direct_messages_profanity
  before insert on public.direct_messages
  for each row execute function public.chat_messages_profanity();

-- The starting list. Re-running adds any missing words and leaves your own additions alone.
insert into public.blocked_words (word, match) values
  -- English
  ('fuck', 'anywhere'), ('fck', 'word'), ('fuk', 'word'), ('fking', 'word'), ('wtf', 'word'), ('stfu', 'word'),
  ('shit', 'word'), ('shitty', 'anywhere'), ('shithead', 'anywhere'), ('bullshit', 'anywhere'),
  ('cunt', 'word'), ('cunts', 'word'), ('bitch', 'anywhere'),
  ('asshole', 'anywhere'), ('ass', 'word'), ('arse', 'word'), ('arsehole', 'anywhere'),
  ('dick', 'word'), ('dickhead', 'anywhere'), ('cock', 'word'), ('cocksucker', 'anywhere'),
  ('pussy', 'word'), ('bastard', 'anywhere'), ('slut', 'anywhere'), ('whore', 'anywhere'),
  ('motherfucker', 'anywhere'), ('twat', 'word'), ('wanker', 'anywhere'), ('prick', 'word'),
  ('retard', 'anywhere'), ('fag', 'word'), ('faggot', 'anywhere'), ('nigger', 'anywhere'), ('nigga', 'anywhere'),
  ('porn', 'anywhere'),
  -- Hinglish (Hindi in English letters)
  ('chutiya', 'anywhere'), ('chutiye', 'anywhere'), ('chutia', 'anywhere'), ('chutiyapa', 'anywhere'), ('chut', 'word'),
  ('bhenchod', 'anywhere'), ('behenchod', 'anywhere'), ('bhenchodd', 'anywhere'), ('benchod', 'anywhere'), ('bhencho', 'anywhere'),
  ('behnchod', 'anywhere'), ('bahenchod', 'anywhere'), ('bahanchod', 'anywhere'),
  ('madarchod', 'anywhere'), ('maderchod', 'anywhere'), ('madarchood', 'anywhere'), ('maadarchod', 'anywhere'), ('madharchod', 'anywhere'),
  ('mc', 'word'), ('bc', 'word'), ('bsdk', 'word'), ('bkl', 'word'), ('mkc', 'word'), ('bkc', 'word'), ('tmkc', 'word'),
  ('bhosdi', 'anywhere'), ('bhosdike', 'anywhere'), ('bhosda', 'anywhere'), ('bhosadi', 'anywhere'), ('bhosdiwale', 'anywhere'),
  ('lund', 'word'), ('loda', 'word'), ('lauda', 'word'), ('lawda', 'word'), ('lavda', 'word'),
  ('lode', 'word'), ('laude', 'word'), ('lawde', 'word'), ('lavde', 'word'), ('lodu', 'word'), ('lodue', 'word'),
  ('gaand', 'word'), ('gand', 'word'), ('gaandu', 'anywhere'), ('gandu', 'word'), ('gandmasti', 'anywhere'),
  ('randi', 'word'), ('randwa', 'word'), ('randibaaz', 'anywhere'), ('randikhana', 'anywhere'),
  ('harami', 'word'), ('haraami', 'word'), ('haramkhor', 'anywhere'), ('haramzada', 'anywhere'), ('haramzade', 'anywhere'),
  ('haraamzaade', 'anywhere'), ('haramjada', 'anywhere'),
  ('chod', 'word'), ('chodu', 'word'), ('chodna', 'word'), ('chudai', 'anywhere'), ('chudna', 'word'), ('chudwa', 'anywhere'),
  ('bhadwa', 'anywhere'), ('bhadwe', 'anywhere'), ('bhadve', 'anywhere'), ('bhadva', 'anywhere'),
  ('jhaant', 'anywhere'), ('jhant', 'word'), ('jhaatu', 'anywhere'), ('jhatu', 'word'),
  ('tatte', 'word'), ('suar', 'word'), ('kutiya', 'word'), ('kamina', 'word'), ('kamine', 'word'), ('kaminey', 'word'),
  ('chinal', 'word'),
  -- Hindi (Devanagari)
  ('चूतिया', 'anywhere'), ('चुतिया', 'anywhere'), ('चूतिये', 'anywhere'), ('चुतिये', 'anywhere'), ('चूत', 'word'),
  ('भेनचोद', 'anywhere'), ('बहनचोद', 'anywhere'), ('बहनचो', 'anywhere'), ('बेनचोद', 'anywhere'), ('भैनचोद', 'anywhere'),
  ('मादरचोद', 'anywhere'), ('मादरचो', 'anywhere'),
  ('भोसडी', 'anywhere'), ('भोसड़ी', 'anywhere'), ('भोसडा', 'anywhere'), ('भोसड़ा', 'anywhere'),
  ('लंड', 'word'), ('लौडा', 'word'), ('लौड़ा', 'word'), ('लोडा', 'word'), ('लौडे', 'word'), ('लौड़े', 'word'), ('लोड़ू', 'word'), ('लोडू', 'word'),
  ('गांड', 'word'), ('गाँड', 'word'), ('गांडू', 'anywhere'), ('गाँडू', 'anywhere'),
  ('रंडी', 'anywhere'), ('हरामी', 'anywhere'), ('हरामज़ादा', 'anywhere'), ('हरामजादा', 'anywhere'), ('हरामज़ादे', 'anywhere'), ('हरामजादे', 'anywhere'), ('हरामखोर', 'anywhere'),
  ('चोद', 'word'), ('चोदू', 'word'), ('चुदाई', 'anywhere'),
  ('भड़वा', 'anywhere'), ('भडवा', 'anywhere'), ('भड़वे', 'anywhere'), ('भडवे', 'anywhere'),
  ('झांट', 'anywhere'), ('झाँट', 'anywhere'), ('झाटू', 'anywhere'), ('कमीना', 'word'), ('कमीने', 'word'), ('कुतिया', 'word'), ('छिनाल', 'word')
on conflict (word) do nothing;
