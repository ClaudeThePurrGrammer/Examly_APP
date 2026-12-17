-- Lets the app tell "no account with this e-mail" from "wrong password" and "this account signs in
-- with Google", so the login and sign-up pages can send the student to the right place.
--
-- It returns only the NAMES of the sign-in methods of an e-mail ('email', 'google', 'apple'), never ids
-- or any other data; an unknown address gives an empty list. Because anyone can ask it, it does let a
-- caller test whether an address has an account — the usual price of a friendly login. Keep Supabase's
-- rate limits on, and remove this function if you would rather give that up.
--
-- Run it in the Supabase SQL editor.

create or replace function public.account_providers(p_email text)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct i.provider), '{}'::text[])
  from auth.users u
  join auth.identities i on i.user_id = u.id
  where lower(u.email) = lower(trim(p_email))
$$;

revoke all on function public.account_providers(text) from public;
grant execute on function public.account_providers(text) to anon, authenticated;
