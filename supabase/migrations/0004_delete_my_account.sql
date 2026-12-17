-- Lets a signed-in student delete their own account from the app: every row they own, then the auth user
-- itself. The app calls `supabase.rpc('delete_my_account')` (no arguments, returns void). It has to be a
-- SQL function because deleting an auth user normally needs the service-role key, and that key must never
-- ship inside the app.
--
-- Run it in the Supabase SQL editor.
--
-- Why the exams are deleted by hand first: since 0002, exams.course_id -> courses is ON DELETE RESTRICT,
-- and RESTRICT is checked right after the cascaded statement, not at commit. Deleting the auth user
-- cascades to BOTH courses and exams, and Postgres does not promise which cascade runs first. When the
-- courses cascade runs first, it finds exams still pointing at them and aborts the whole delete.
-- (Whether a bare `delete from auth.users` actually fails depends on the order Postgres fires the two
-- cascade triggers, which is an implementation detail; supabase/tests/delete_my_account.test.sql prints
-- what it did on a stock Postgres. Either way the explicit delete below is the safe path.)
-- Deleting the exams first cascades to topics, study_sessions, quiz_attempts and the Aurey
-- threads/messages, and sets materials.exam_id/topic_id to NULL; after that the auth.users delete can
-- remove everything else (profiles, courses, deadlines, lessons, personal_tasks, materials, aurey_*,
-- aurey_daily_usage, and auth.sessions/auth.identities) without hitting the RESTRICT.
--
-- Access tokens: Supabase does not revoke a user's JWTs when the user is deleted, so the current one stays
-- valid until it expires. The client therefore signs out locally right after the call. A stale token can
-- not write anything anyway: every table's user_id references auth.users, so an insert fails.
--
-- Storage: no bucket exists yet in these migrations, although materials of kind pdf/audio/video carry a
-- storage_path. storage.objects does NOT cascade from auth.users, so when a bucket is introduced, its
-- objects owned by this user must be removed here as well, before the auth user is deleted.
--
-- RLS: no new policy is needed. The function is SECURITY DEFINER, so it bypasses RLS on purpose, and it is
-- scoped only by auth.uid(), which the caller cannot choose. The tables keep their "own rows" policies.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Must precede the auth.users delete; see the header for why.
  delete from public.exams where user_id = v_uid;

  delete from auth.users where id = v_uid;
end;
$$;

-- SECURITY DEFINER functions in public are executable by PUBLIC by default. Only signed-in users may call
-- this one (the body also refuses a null auth.uid(), as a second line of defence).
revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
