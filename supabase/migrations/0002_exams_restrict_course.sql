-- Data integrity: deleting a course must never silently delete its exams (and, through them, topics,
-- study sessions and quiz history). The app already refuses to delete a course that has exams; this
-- makes the database refuse it too, whatever client asks.
--
-- Run in the Supabase SQL editor. The constraint name below is Postgres's default for
-- `foreign key (course_id, user_id)` on public.exams; if it fails with "does not exist", list the real
-- name with:
--   select conname from pg_constraint where conrelid = 'public.exams'::regclass and contype = 'f';

alter table public.exams drop constraint if exists exams_course_id_user_id_fkey;

alter table public.exams
  add constraint exams_course_id_user_id_fkey
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete restrict;
