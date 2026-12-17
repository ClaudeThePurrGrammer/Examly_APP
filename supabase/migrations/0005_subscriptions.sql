-- Subscription plan per user. A missing row means Free: the server treats absence as 'free', so there is
-- deliberately NO trigger on auth.users that creates a row at sign-up.
--
-- Written only by the server with the service role (payment-provider webhooks), which bypasses RLS and
-- grants. The client must never be able to write here, otherwise a user could upgrade themselves; so
-- authenticated gets no insert/update/delete privilege and the table has no write policy.
-- Run it in the Supabase SQL editor.

create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active'
    check (status in ('active', 'trialing', 'past_due', 'canceled', 'expired')),
  current_period_end timestamptz,
  provider text,
  provider_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index subscriptions_provider_customer_id_key
  on public.subscriptions (provider_customer_id) where provider_customer_id is not null;

create trigger subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

create policy "read own subscription" on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

-- Column-level read: provider ids are internal billing data the app does not need. Table-level privileges
-- are revoked first because a column grant does not narrow an existing table-level one.
revoke all on public.subscriptions from anon;
revoke all on public.subscriptions from authenticated;
grant select (user_id, plan, status, current_period_end) on public.subscriptions to authenticated;
