-- Resets ONE account's study data on the server, so that account starts again as if it had just signed in
-- for the first time. Run it by hand in the Supabase SQL editor. It is not a migration: it lives in
-- supabase/scripts/, so nothing applies it by itself.
--
-- DELETES, for the one account whose e-mail you put below:
--   profile, courses, exams, topics, study sessions, quiz attempts, deadlines, lessons, personal tasks,
--   materials, Aurey threads / messages / action log, and (once migration 0007 is applied) decks and
--   flashcards.
--
-- KEEPS:
--   * the sign-in itself (auth.users), so Google login keeps working;
--   * every other account;
--   * aurey_daily_usage, so a reset does not hand out a fresh daily quota;
--   * subscriptions (migration 0005): a plan is not study data.
--
-- STORAGE is not touched. The "materials" bucket is a transit bucket (the backend deletes a file as soon as
-- it is converted). Removing files through SQL would leave the stored bytes behind, so if you ever need to
-- clear it, use Storage in the dashboard.
--
-- ORDER MATTERS. The app keeps a working copy on the phone and syncs it with this database, so a phone that
-- still holds the old data could write it back right after the script ran. As far as the sync code reads
-- (not tested on a device):
--   1. On the phone: Impostazioni -> "Cancella i dati e ricomincia". Then close the app completely.
--   2. Run this script.
--   3. Open the app and go through onboarding. Enter at least one course and one exam: an onboarding with
--      nothing entered fills the semester with demo data.
--
-- To reset another account, run it again with that account's e-mail.
--
-- HOW TO RUN: set v_email below, run once as it is (it only checks that the account exists and says so),
-- then set v_confirm to 'RESET' and run again. The whole block is one transaction: it deletes everything or
-- nothing.

do $reset$
declare
  -- The e-mail of the account to reset, as shown in Authentication > Users.
  v_email   text := 'CHANGE-ME@example.com';
  -- Nothing is deleted until this says RESET.
  v_confirm text := 'NO';

  v_ids  uuid[];
  v_uid  uuid;
  v_left bigint;
begin
  select array_agg(id) into v_ids from auth.users where lower(email) = lower(v_email);

  if v_ids is null or cardinality(v_ids) <> 1 then
    raise exception 'Expected exactly one account with e-mail "%", found %. Nothing was deleted.',
      v_email, coalesce(cardinality(v_ids), 0);
  end if;
  v_uid := v_ids[1];

  if v_confirm <> 'RESET' then
    raise notice 'Account % found. Set v_confirm to ''RESET'' and run again to delete its data. Nothing was deleted.',
      left(v_uid::text, 8);
    return;
  end if;

  -- Children before parents. Every foreign key is composite (x_id, user_id), and exams.course_id is
  -- ON DELETE RESTRICT since migration 0002, so courses go last.
  delete from public.aurey_messages  where user_id = v_uid;
  delete from public.aurey_threads   where user_id = v_uid;
  delete from public.aurey_action_log where user_id = v_uid;
  delete from public.quiz_attempts   where user_id = v_uid;

  -- Migration 0007 (decks and flashcards) may not be applied yet.
  if to_regclass('public.flashcards') is not null then
    execute 'delete from public.flashcards where user_id = $1' using v_uid;
  end if;
  if to_regclass('public.decks') is not null then
    execute 'delete from public.decks where user_id = $1' using v_uid;
  end if;

  delete from public.materials       where user_id = v_uid;
  delete from public.study_sessions  where user_id = v_uid;
  delete from public.topics          where user_id = v_uid;
  delete from public.exams           where user_id = v_uid;
  delete from public.deadlines       where user_id = v_uid;
  delete from public.lessons         where user_id = v_uid;
  delete from public.courses         where user_id = v_uid;
  delete from public.personal_tasks  where user_id = v_uid;

  -- A new account has no profile row until the app writes one; without it onboarding runs again.
  delete from public.profiles        where user_id = v_uid;

  select
      (select count(*) from public.aurey_messages   where user_id = v_uid)
    + (select count(*) from public.aurey_threads    where user_id = v_uid)
    + (select count(*) from public.aurey_action_log where user_id = v_uid)
    + (select count(*) from public.quiz_attempts    where user_id = v_uid)
    + (select count(*) from public.materials        where user_id = v_uid)
    + (select count(*) from public.study_sessions   where user_id = v_uid)
    + (select count(*) from public.topics           where user_id = v_uid)
    + (select count(*) from public.exams            where user_id = v_uid)
    + (select count(*) from public.deadlines        where user_id = v_uid)
    + (select count(*) from public.lessons          where user_id = v_uid)
    + (select count(*) from public.courses          where user_id = v_uid)
    + (select count(*) from public.personal_tasks   where user_id = v_uid)
    + (select count(*) from public.profiles         where user_id = v_uid)
  into v_left;

  raise notice 'Done. Rows left for account %: % (expected 0).', left(v_uid::text, 8), v_left;
end
$reset$;
