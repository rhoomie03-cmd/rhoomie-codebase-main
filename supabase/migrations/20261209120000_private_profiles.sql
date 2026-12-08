-- Rhoomie: lock down profiles and photos, and let people delete their account.
--
-- Run in Supabase → SQL Editor AFTER the city sub-rooms file. Safe to run more than once.
--
-- What changes:
--   1. Profiles: a member can read ONLY their own profile row. Admins can read all.
--      (Before, any logged-in member could read every column of every profile.)
--      Discover, matches and chat keep working: they already go through database
--      functions that only hand out what a card needs.
--   2. Photos: the profile-photos bucket becomes private. A photo opens only for
--      its owner, admins, and logged-in members allowed to see that profile
--      (it's live, or you've matched, and neither of you blocked the other).
--   3. "Delete my account": removes the login and everything linked to it.

-- ─────────────────────────────────────────────────────────────
-- 1. Profiles: own row only (admins see all)
-- ─────────────────────────────────────────────────────────────
drop policy if exists "Logged-in members can see profiles" on public.profiles;
drop policy if exists "See your own profile (admins see all)" on public.profiles;
create policy "See your own profile (admins see all)"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

-- The "Say hi" rule used to look at the other person's profile directly, which
-- members can no longer do. This helper checks it on their behalf and says only yes/no.
create or replace function public.is_live_member(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = target and p.is_live and p.banned_at is null);
$$;
revoke execute on function public.is_live_member(uuid) from public, anon;
grant execute on function public.is_live_member(uuid) to authenticated;

drop policy if exists "Say hi as yourself to a live, unblocked member" on public.likes;
create policy "Say hi as yourself to a live, unblocked member"
  on public.likes for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and public.is_live_member((select auth.uid()))
    and public.is_live_member(to_user)
    and not public.is_blocked_between(from_user, to_user)
  );

-- ─────────────────────────────────────────────────────────────
-- 2. Private profile photos
-- ─────────────────────────────────────────────────────────────
-- Photos live in profile-photos/<member id>/…; `folder` is that member id.
create or replace function public.can_view_member_photos(folder text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.profiles p
    where p.id::text = folder
      and (
        p.id = (select auth.uid())
        or public.is_admin()
        or (
          not public.is_blocked_between((select auth.uid()), p.id)
          and (
            (p.is_live and p.banned_at is null)
            or exists (
              select 1 from public.matches m
              where m.user_a = least((select auth.uid()), p.id)
                and m.user_b = greatest((select auth.uid()), p.id)
            )
          )
        )
      )
  );
$$;
revoke execute on function public.can_view_member_photos(text) from public, anon;
grant execute on function public.can_view_member_photos(text) to authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    update storage.buckets set public = false where id = 'profile-photos';

    drop policy if exists "View allowed profile photos" on storage.objects;
    create policy "View allowed profile photos" on storage.objects for select to authenticated
      using (bucket_id = 'profile-photos' and public.can_view_member_photos((storage.foldername(name))[1]));
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 3. Delete my account
-- ─────────────────────────────────────────────────────────────
-- The app removes the person's photos first (files can only be deleted through
-- Storage), then calls this. Deleting the login removes the profile, lifestyle
-- answers, budget, likes, matches, 1:1 chats, city messages and reports they
-- filed, because every table is linked to it with "on delete cascade".
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Please log in again.' using errcode = 'P0001';
  end if;
  delete from auth.users where id = me;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
