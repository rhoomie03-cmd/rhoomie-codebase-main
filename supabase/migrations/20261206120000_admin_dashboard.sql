-- Rhoomie admin dashboard: admin role, bans, moderation and stats.
-- Run once in Supabase → SQL Editor, AFTER the MVP setup file.
-- Safe to run again: it only adds or replaces things, never deletes data.
--
-- Safety model: only people listed in public.admins are admins. Every admin
-- action below is a database function that first checks "is this person an
-- admin?" and refuses otherwise. So hiding the /admin page is not what keeps
-- people out — the database is.

-- ─────────────────────────────────────────────────────────────
-- Who is an admin. Nobody can add themselves from the website:
-- there is no insert/update permission for members. You add admins
-- yourself in the SQL Editor (see README → "Make yourself an admin").
-- ─────────────────────────────────────────────────────────────
create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

-- ─────────────────────────────────────────────────────────────
-- Bans. Members can't touch these columns (they may only update
-- full_name and city_slug — see the MVP setup's grants).
-- ─────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists banned_at  timestamptz;
alter table public.profiles add column if not exists ban_reason text;

-- Banned members can't post…
drop policy if exists "Members post only in their own city" on public.chat_messages;
create policy "Members post only in their own city"
  on public.chat_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and city_slug = (select p.city_slug from public.profiles p where p.id = (select auth.uid()))
    and exists (select 1 from public.cities c where c.slug = city_slug and c.active)
    and not exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.banned_at is not null
    )
  );

-- …or file reports.
drop policy if exists "Members can file reports as themselves" on public.reports;
create policy "Members can file reports as themselves"
  on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and not exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.banned_at is not null
    )
  );

-- Same message-saving rules as before, plus a clear "suspended" error.
create or replace function public.prepare_chat_message()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  recent int;
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.hidden := false;
  new.body := btrim(new.body);

  if exists (select 1 from public.profiles p where p.id = new.user_id and p.banned_at is not null) then
    raise exception 'Your account has been suspended.' using errcode = 'P0001';
  end if;

  select count(*) into recent
  from public.chat_messages m
  where m.user_id = new.user_id
    and m.created_at > now() - interval '10 seconds';
  if recent >= 5 then
    raise exception 'Too many messages. Please wait a few seconds.'
      using errcode = 'P0001';
  end if;

  select coalesce(p.full_name, 'Member') into new.sender_name
  from public.profiles p where p.id = new.user_id;

  -- Indian mobile numbers, with or without +91 / 0, spaces or dashes.
  new.body := regexp_replace(
    new.body,
    '(\+?91[\s.-]?|\m0)?[6-9]([\s.-]?[0-9]){9}\M',
    '[phone hidden]',
    'g'
  );
  return new;
end;
$$;

-- Helper: stop unless the caller is an admin.
create or replace function public.assert_admin()
returns void
language plpgsql
stable
security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Admin: stats for the overview page.
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.assert_admin();
  select jsonb_build_object(
    'total_users',     (select count(*) from public.profiles),
    'signups_today',   (select count(*) from public.profiles where created_at >= date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'),
    'signups_7d',      (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'signups_30d',     (select count(*) from public.profiles where created_at > now() - interval '30 days'),
    'banned_users',    (select count(*) from public.profiles where banned_at is not null),
    'total_messages',  (select count(*) from public.chat_messages),
    'messages_7d',     (select count(*) from public.chat_messages where created_at > now() - interval '7 days'),
    'open_reports',    (select count(*) from public.reports where status = 'open'),
    'signups_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'count', d.n) order by d.day), '[]'::jsonb)
      from (
        select g.day::date as day,
               (select count(*) from public.profiles p
                 where (p.created_at at time zone 'Asia/Kolkata')::date = g.day::date) as n
        from generate_series(
          (now() at time zone 'Asia/Kolkata')::date - 29,
          (now() at time zone 'Asia/Kolkata')::date,
          interval '1 day'
        ) as g(day)
      ) d
    ),
    'cities', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug', c.slug,
        'name', c.name,
        'active', c.active,
        'members',     (select count(*) from public.profiles p where p.city_slug = c.slug),
        'messages',    (select count(*) from public.chat_messages m where m.city_slug = c.slug),
        'messages_7d', (select count(*) from public.chat_messages m where m.city_slug = c.slug and m.created_at > now() - interval '7 days')
      ) order by c.sort_order), '[]'::jsonb)
      from public.cities c
    )
  ) into result;
  return result;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Admin: list and search members (name, phone, email or member id).
-- Phone and email live in Supabase's private auth table, so only
-- this admin-checked function can show them.
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_list_users(
  search text default null,
  only_banned boolean default false,
  page_size int default 50,
  page_offset int default 0
)
returns table (
  id uuid,
  full_name text,
  city_slug text,
  phone text,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  banned_at timestamptz,
  ban_reason text,
  message_count bigint,
  report_count bigint,
  is_admin boolean,
  total_count bigint
)
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  q text := nullif(btrim(coalesce(search, '')), '');
  digits text := nullif(regexp_replace(coalesce(search, ''), '\D', '', 'g'), '');
begin
  perform public.assert_admin();
  return query
  select
    p.id,
    p.full_name,
    p.city_slug,
    u.phone::text,
    u.email::text,
    p.created_at,
    u.last_sign_in_at,
    p.banned_at,
    p.ban_reason,
    (select count(*) from public.chat_messages m where m.user_id = p.id),
    (select count(*) from public.reports r where r.reported_user_id = p.id),
    exists (select 1 from public.admins a where a.user_id = p.id),
    count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  where (not only_banned or p.banned_at is not null)
    and (
      q is null
      or p.id::text = q
      or p.full_name ilike '%' || q || '%'
      or u.email ilike '%' || q || '%'
      or (digits is not null and length(digits) >= 4 and u.phone like '%' || digits || '%')
    )
  order by p.created_at desc
  limit least(greatest(page_size, 1), 200)
  offset greatest(page_offset, 0);
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Admin: ban / unban. A ban stops posting and reporting at once,
-- can optionally hide everything they've posted, and also blocks
-- them from logging in again (Supabase's own ban).
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_set_ban(
  target uuid,
  banned boolean,
  reason text default null,
  hide_messages boolean default false
)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  if target = (select auth.uid()) then
    raise exception 'You can''t ban yourself.' using errcode = 'P0001';
  end if;
  if banned and exists (select 1 from public.admins a where a.user_id = target) then
    raise exception 'Remove their admin rights before banning them.' using errcode = 'P0001';
  end if;

  update public.profiles
     set banned_at  = case when banned then coalesce(banned_at, now()) else null end,
         ban_reason = case when banned then nullif(left(btrim(coalesce(reason, '')), 200), '') else null end
   where id = target;

  if banned and hide_messages then
    update public.chat_messages set hidden = true where user_id = target;
  end if;

  -- Block (or allow) future logins too. If this project's database role
  -- isn't allowed to change the auth table, the in-app ban above still holds.
  begin
    update auth.users
       set banned_until = case when banned then '2999-12-31'::timestamptz else null end
     where id = target;
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Admin: reported-messages queue.
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_list_reports(
  status_filter text default 'open',
  page_size int default 50,
  page_offset int default 0
)
returns table (
  id bigint,
  reason text,
  status text,
  created_at timestamptz,
  reporter_id uuid,
  reporter_name text,
  reported_user_id uuid,
  reported_user_name text,
  reported_user_banned boolean,
  message_id bigint,
  message_body text,
  message_city text,
  message_created_at timestamptz,
  message_hidden boolean,
  total_count bigint
)
language plpgsql
stable
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
  select
    r.id, r.reason, r.status, r.created_at,
    r.reporter_id, rp.full_name,
    r.reported_user_id, tp.full_name, (tp.banned_at is not null),
    m.id, m.body, m.city_slug, m.created_at, m.hidden,
    count(*) over ()
  from public.reports r
  left join public.profiles rp on rp.id = r.reporter_id
  left join public.profiles tp on tp.id = r.reported_user_id
  left join public.chat_messages m on m.id = r.message_id
  where status_filter is null or status_filter = 'all' or r.status = status_filter
  order by r.created_at desc
  limit least(greatest(page_size, 1), 200)
  offset greatest(page_offset, 0);
end;
$$;

-- Remove a message: it disappears for everyone but stays in the
-- database (hidden) so the report keeps its evidence.
-- Every open report on that message is marked "actioned".
create or replace function public.admin_remove_message(target_message bigint)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.chat_messages set hidden = true where id = target_message;
  update public.reports set status = 'actioned'
   where message_id = target_message and status in ('open', 'reviewed');
end;
$$;

-- Put a removed message back (for mistakes).
create or replace function public.admin_restore_message(target_message bigint)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.chat_messages set hidden = false where id = target_message;
end;
$$;

-- Close a report without removing anything (or re-open it).
create or replace function public.admin_set_report_status(target_report bigint, new_status text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  if new_status not in ('open', 'reviewed', 'actioned', 'dismissed') then
    raise exception 'Unknown status.' using errcode = 'P0001';
  end if;
  update public.reports set status = new_status where id = target_report;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Admin: switch a city's chatroom on or off.
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_set_city_active(target_city text, make_active boolean)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.cities set active = make_active where slug = target_city;
  if not found then
    raise exception 'No such city.' using errcode = 'P0001';
  end if;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Who may call what. Postgres lets everyone run new functions by
-- default; take that away and give it back to logged-in members only
-- (the functions themselves then refuse anyone who isn't an admin).
-- ─────────────────────────────────────────────────────────────
revoke execute on function public.is_admin()                                  from public, anon;
revoke execute on function public.assert_admin()                              from public, anon, authenticated;
revoke execute on function public.admin_stats()                               from public, anon;
revoke execute on function public.admin_list_users(text, boolean, int, int)   from public, anon;
revoke execute on function public.admin_set_ban(uuid, boolean, text, boolean) from public, anon;
revoke execute on function public.admin_list_reports(text, int, int)          from public, anon;
revoke execute on function public.admin_remove_message(bigint)                from public, anon;
revoke execute on function public.admin_restore_message(bigint)               from public, anon;
revoke execute on function public.admin_set_report_status(bigint, text)       from public, anon;
revoke execute on function public.admin_set_city_active(text, boolean)        from public, anon;

grant execute on function public.is_admin()                                  to authenticated;
grant execute on function public.admin_stats()                               to authenticated;
grant execute on function public.admin_list_users(text, boolean, int, int)   to authenticated;
grant execute on function public.admin_set_ban(uuid, boolean, text, boolean) to authenticated;
grant execute on function public.admin_list_reports(text, int, int)          to authenticated;
grant execute on function public.admin_remove_message(bigint)                to authenticated;
grant execute on function public.admin_restore_message(bigint)               to authenticated;
grant execute on function public.admin_set_report_status(bigint, text)       to authenticated;
grant execute on function public.admin_set_city_active(text, boolean)        to authenticated;
