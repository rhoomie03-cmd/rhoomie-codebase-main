-- Rhoomie: let members see who they've blocked, and unblock them.
--
-- Run in Supabase → SQL Editor AFTER the private profiles file. Safe to run more than once.
--
-- Members can only read their own profile row, so the "Blocked profiles" page can't
-- look up the names of people they blocked directly. This function hands back just
-- the name and when they were blocked, and only for people YOU blocked.
-- Unblocking is a plain delete on public.blocks, which members could already do.

create or replace function public.my_blocked()
returns table (id uuid, full_name text, blocked_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.full_name, b.created_at
  from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;

revoke execute on function public.my_blocked() from public, anon;
grant execute on function public.my_blocked() to authenticated;
