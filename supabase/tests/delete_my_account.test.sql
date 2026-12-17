-- Test for supabase/migrations/0004_delete_my_account.sql on a THROWAWAY STOCK POSTGRES (not Supabase).
--
-- HOW TO RUN (needs Docker; from the repo root, bash):
--   docker run -d --name dma-pg -e POSTGRES_PASSWORD=x postgres:17
--   docker cp supabase dma-pg:/s
--   docker exec dma-pg sh -c 'until pg_isready -U postgres; do sleep 1; done'
--   docker exec -w /s/tests dma-pg psql -U postgres -v ON_ERROR_STOP=1 -f delete_my_account.test.sql
--   docker rm -f dma-pg
-- A passing run ends with "ALL ASSERTIONS PASSED".
--
-- WHAT THIS IS NOT: Supabase. The auth schema below is a hand-written stub (users, identities, sessions
-- with ON DELETE CASCADE, and auth.uid() reading request.jwt.claim.sub). Real GoTrue tables have more
-- columns and Supabase adds its own roles, grants and triggers. Re-check in a Supabase project.

\set QUIET on
\set VERBOSITY terse

-- ---------------------------------------------------------------------------
-- Stub of the Supabase pieces the migrations rely on
-- ---------------------------------------------------------------------------
create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (id uuid primary key, email text);
create table auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null
);
create table auth.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade
);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

\ir ../migrations/0001_init.sql
\ir ../migrations/0002_exams_restrict_course.sql
\ir ../migrations/0004_delete_my_account.sql
\ir ../migrations/0005_subscriptions.sql

-- ---------------------------------------------------------------------------
-- Seed: users A, B and C, each with a row in every table. Seeded as superuser (bypasses RLS).
-- ---------------------------------------------------------------------------
create function pg_temp.seed(u uuid, tag text) returns void language plpgsql as $$
declare
  c uuid := gen_random_uuid(); c2 uuid := gen_random_uuid();
  e uuid := gen_random_uuid(); e2 uuid := gen_random_uuid();
  t uuid := gen_random_uuid(); s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid();
  th uuid := gen_random_uuid();
begin
  insert into auth.users values (u, tag || '@example.test');
  insert into auth.identities (user_id, provider) values (u, 'email'), (u, 'google');
  insert into auth.sessions (user_id) values (u), (u);
  insert into public.profiles (user_id, name) values (u, tag);
  insert into public.courses (id, user_id, name) values (c, u, 'C1 ' || tag), (c2, u, 'C2 ' || tag);
  insert into public.exams (id, user_id, course_id, name, date) values
    (e, u, c, 'E1', '2027-01-10'), (e2, u, c, 'E2', '2027-02-10');
  insert into public.topics (id, user_id, exam_id, title) values (t, u, e, 'T1');
  insert into public.study_sessions (id, user_id, topic_id, title, date, duration_minutes, status, completed_at)
    values (s1, u, t, 'S1', '2027-01-01', 30, 'done', now());
  insert into public.study_sessions (id, user_id, topic_id, title, date, duration_minutes, rescheduled_from)
    values (s2, u, t, 'S2', '2027-01-02', 30, s1);
  insert into public.quiz_attempts (user_id, topic_id, question_count, correct_count, mastery_before, mastery_after)
    values (u, t, 5, 3, 0, 1);
  insert into public.materials (user_id, exam_id, topic_id, title, source_text)
    values (u, e, t, 'M filed', repeat('x', 30)), (u, null, null, 'M loose', repeat('y', 30));
  insert into public.deadlines (user_id, course_id, title, date) values (u, c, 'D', '2027-03-01');
  insert into public.lessons (user_id, course_id, weekday, start_time, end_time)
    values (u, c, 1, '09:00', '10:00');
  insert into public.personal_tasks (user_id, title, date) values (u, 'P', '2027-03-01');
  insert into public.aurey_threads (id, user_id, scope) values (th, u, 'global');
  insert into public.aurey_threads (user_id, scope, exam_id) values (u, 'exam', e);
  insert into public.aurey_threads (user_id, scope, session_id) values (u, 'session', s1);
  insert into public.aurey_messages (user_id, thread_id, role, content) values (u, th, 'user', 'hi');
  insert into public.aurey_action_log (user_id, type, summary) values (u, 'add_exam', 'x');
  insert into public.aurey_daily_usage (user_id, day, message_count) values (u, current_date, 3);
  insert into public.subscriptions (user_id, plan, provider, provider_customer_id)
    values (u, 'pro', 'stripe', 'cus_' || tag);
end $$;

-- Total rows owned by a user across every public table with user_id, plus the three auth tables.
create function pg_temp.rows_of(u uuid) returns bigint language plpgsql as $$
declare r record; n bigint; total bigint := 0;
begin
  for r in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'user_id' loop
    execute format('select count(*) from public.%I where user_id = $1', r.table_name) into n using u;
    total := total + n;
  end loop;
  total := total + (select count(*) from auth.users where id = u)
                 + (select count(*) from auth.identities where user_id = u)
                 + (select count(*) from auth.sessions where user_id = u);
  return total;
end $$;

select pg_temp.seed('aaaaaaaa-0000-0000-0000-00000000000a', 'A');
select pg_temp.seed('bbbbbbbb-0000-0000-0000-00000000000b', 'B');
select pg_temp.seed('cccccccc-0000-0000-0000-00000000000c', 'C');

create temp table snap as
  select pg_temp.rows_of('bbbbbbbb-0000-0000-0000-00000000000b') as b_before,
         pg_temp.rows_of('aaaaaaaa-0000-0000-0000-00000000000a') as a_before;
grant select on snap to public;

do $$ begin
  assert (select a_before from snap) > 20, 'seed for A looks too small';
  assert (select a_before from snap) = (select b_before from snap), 'A and B seeds should match';
end $$;

-- ---------------------------------------------------------------------------
-- Finding: is a bare `delete from auth.users` a problem after 0002? (user C, who is then cleaned up
-- through the function, which also proves the function works for a second user)
-- ---------------------------------------------------------------------------
do $$
begin
  begin
    delete from auth.users where id = 'cccccccc-0000-0000-0000-00000000000c';
    raise notice 'FINDING: bare delete from auth.users SUCCEEDED (cascade order happened to work)';
    raise exception 'finding_rolled_back';  -- undo it so C stays seeded
  exception
    when foreign_key_violation then
      raise notice 'FINDING: bare delete from auth.users FAILED with foreign_key_violation (%)', sqlerrm;
    when raise_exception then
      if sqlerrm <> 'finding_rolled_back' then raise; end if;
  end;
  assert exists (select 1 from auth.users where id = 'cccccccc-0000-0000-0000-00000000000c'),
    'C must still exist after the experiment';
end $$;

-- ---------------------------------------------------------------------------
-- (c) anon and a token without sub must fail, and nothing is deleted
-- ---------------------------------------------------------------------------
do $$
declare ok boolean := false;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-00000000000a', false);
  set role anon;
  begin
    perform public.delete_my_account();
  exception when insufficient_privilege then ok := true;
  end;
  reset role;
  assert ok, 'anon must get insufficient_privilege even with a sub claim';

  ok := false;
  perform set_config('request.jwt.claim.sub', '', false);
  set role authenticated;
  begin
    perform public.delete_my_account();
  exception when sqlstate '28000' then ok := true;
  end;
  reset role;
  assert ok, 'authenticated without sub must raise 28000 not authenticated';

  assert pg_temp.rows_of('aaaaaaaa-0000-0000-0000-00000000000a') = (select a_before from snap),
    'failed calls must not delete anything';
end $$;

-- ---------------------------------------------------------------------------
-- (a)(b) authenticated as A deletes A and only A
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-00000000000a', false) \gset
set role authenticated;
select public.delete_my_account();
reset role;

do $$
declare r record; n bigint;
begin
  assert pg_temp.rows_of('aaaaaaaa-0000-0000-0000-00000000000a') = 0, 'A still has rows';
  -- Per-table detail, so a leftover names its table.
  for r in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'user_id' loop
    execute format('select count(*) from public.%I where user_id = $1', r.table_name)
      into n using 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid;
    assert n = 0, 'leftover rows in public.' || r.table_name;
  end loop;
  assert (select count(*) from public.subscriptions where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a') = 0,
    'subscriptions row left behind';
  assert (select count(*) from auth.users where id = 'aaaaaaaa-0000-0000-0000-00000000000a') = 0, 'auth.users';
  assert (select count(*) from auth.identities where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a') = 0, 'identities';
  assert (select count(*) from auth.sessions where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a') = 0, 'sessions';
  assert pg_temp.rows_of('bbbbbbbb-0000-0000-0000-00000000000b') = (select b_before from snap),
    'B changed after A was deleted';
  assert pg_temp.rows_of('cccccccc-0000-0000-0000-00000000000c') = (select b_before from snap),
    'C changed after A was deleted';
end $$;

-- ---------------------------------------------------------------------------
-- (d) second call with the same (now stale) sub: no error, nothing else touched
-- ---------------------------------------------------------------------------
set role authenticated;
select public.delete_my_account();
reset role;

do $$ begin
  assert pg_temp.rows_of('bbbbbbbb-0000-0000-0000-00000000000b') = (select b_before from snap),
    'B changed after the repeated call';
  assert pg_temp.rows_of('cccccccc-0000-0000-0000-00000000000c') = (select b_before from snap),
    'C changed after the repeated call';
end $$;

-- ---------------------------------------------------------------------------
-- Function works for another user too (C), and B still untouched
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-00000000000c', false) \gset
set role authenticated;
select public.delete_my_account();
reset role;

do $$ begin
  assert pg_temp.rows_of('cccccccc-0000-0000-0000-00000000000c') = 0, 'C still has rows';
  assert pg_temp.rows_of('bbbbbbbb-0000-0000-0000-00000000000b') = (select b_before from snap),
    'B changed after C was deleted';
  -- Privileges as stored: nobody but authenticated (and the owner) may execute it.
  assert not has_function_privilege('anon', 'public.delete_my_account()', 'execute'), 'anon can execute';
  assert has_function_privilege('authenticated', 'public.delete_my_account()', 'execute'), 'authenticated cannot';
  assert not has_function_privilege('public', 'public.delete_my_account()', 'execute'), 'PUBLIC can execute';
end $$;

\echo ALL ASSERTIONS PASSED
