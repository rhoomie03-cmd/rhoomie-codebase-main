-- Rhoomie: clearer login errors ("No account found" / "Sign-up not finished").
--
-- Run in Supabase → SQL Editor AFTER the other setup files. Safe to run more than once.
--
-- Supabase answers "Invalid login credentials" both when the password is wrong
-- and when there is no account at all, so the login page can't tell them apart.
-- This function lets the login page ask, only after a failed login, which case it is.
--
-- It returns just one word and nothing else about the account:
--   'none'        no account for this number/email
--   'unverified'  an account exists but sign-up (OTP / email confirm) was never finished
--   'ok'          a finished account exists (so the password was wrong)
--
-- Trade-off: anyone can use it to learn whether a number has a Rhoomie account.
-- Supabase's own login rate limits still apply to the login attempt that comes first.

create or replace function public.login_account_status(p_phone text default null, p_email text default null)
returns text
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v_digits text := nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '');
  v_email  text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_confirmed boolean;
begin
  if v_digits is null and v_email is null then
    return 'none';
  end if;

  select case
           when v_digits is not null then u.phone_confirmed_at is not null
           else u.email_confirmed_at is not null
         end
    into v_confirmed
    from auth.users u
   where (v_digits is not null and regexp_replace(coalesce(u.phone, ''), '\D', '', 'g') = v_digits)
      or (v_digits is null and lower(u.email) = v_email)
   order by u.created_at desc
   limit 1;

  if not found then
    return 'none';
  end if;
  return case when v_confirmed then 'ok' else 'unverified' end;
end;
$$;

revoke all on function public.login_account_status(text, text) from public;
grant execute on function public.login_account_status(text, text) to anon, authenticated;
