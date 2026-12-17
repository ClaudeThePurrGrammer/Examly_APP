-- Examly — initial schema.
--
-- Mirrors what the app keeps today in AsyncStorage (src/types/index.ts,
-- src/services/*.service.ts) plus the fields the v2 design needs
-- (docs/design-v2). Every row belongs to exactly one auth user; Row Level
-- Security is the only thing standing between students, so every table has
-- it on and a single "own rows" policy.
--
-- Conventions:
-- * `user_id` defaults to auth.uid(), so the client never has to send it and
--   can't send someone else's (the policy's WITH CHECK rejects it anyway).
-- * Child tables reference their parent through (id, user_id) composite
--   keys. RLS alone only checks that the *new* row is mine; without the
--   composite key a student could attach a topic to another student's exam
--   by guessing its uuid. The database refuses that instead of the app.
-- * Dates the app treats as calendar days (ISODate, "YYYY-MM-DD") are `date`,
--   never timestamptz: an exam on the 15th must stay on the 15th whatever the
--   phone's timezone.
-- * Ids are uuids with a server default, but the client may generate them:
--   offline-first sync needs ids before the row ever reaches the server.

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles — StudentProfile + StudyPreferences + per-account settings.
-- One row per user: they are always read together (onboarding, Profilo,
-- planner), so splitting them would only add joins.
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  university text not null default '',
  degree text not null default '',

  -- StudyPreferences ("Obiettivi" in the v2 Profilo).
  daily_minutes integer not null default 120 check (daily_minutes between 1 and 1440),
  -- 0 = Sunday … 6 = Saturday, same as Date.prototype.getDay() in the app.
  preferred_days smallint[] not null default '{1,2,3,4,5}'
    check (preferred_days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  target_date date,
  priority text not null default 'equilibrio'
    check (priority in ('voti-alti', 'superare-tutti', 'recupero', 'equilibrio')),

  onboarding_completed boolean not null default false,
  -- v2 "Personalizza Aurey". Lives on the account, not the device, so the
  -- chosen look follows the student to a new phone.
  aurey_appearance text not null default 'filo'
    check (aurey_appearance in ('filo', 'scintilla', 'fumetto', 'alba')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------------

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index courses_user_id_idx on public.courses (user_id);

-- ---------------------------------------------------------------------------
-- exams — Exam. `topicIds` is not stored: topics point at their exam.
-- ---------------------------------------------------------------------------

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  name text not null check (length(trim(name)) > 0),
  date date not null,
  -- CFU, shown on the v2 Home/Esami rows. Optional as in the TS type.
  credits smallint check (credits between 1 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

-- "Next exam" and Esami's Dopo/Passati split are both "my exams by date".
create index exams_user_date_idx on public.exams (user_id, date);
create index exams_course_id_idx on public.exams (course_id);

-- ---------------------------------------------------------------------------
-- topics — Topic
-- ---------------------------------------------------------------------------

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exam_id uuid not null,
  title text not null check (length(trim(title)) > 0),
  weight real not null default 0.25 check (weight >= 0),
  -- MasteryLevel: 0 = untouched, 4 = solid. Until now this was enforced
  -- only by the TS type; a bad write from any client stops here.
  mastery smallint not null default 0 check (mastery between 0 and 4),
  notes text not null default '',
  -- v2 shows "Salvato" when notes are saved; kept apart from updated_at so a
  -- mastery change doesn't look like a notes edit.
  notes_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete cascade
);

-- Exam detail lists an exam's topics weakest first.
create index topics_exam_mastery_idx on public.topics (exam_id, mastery);
create index topics_user_id_idx on public.topics (user_id);

-- ---------------------------------------------------------------------------
-- deadlines — Deadline (consegna, laboratorio, progetto)
-- ---------------------------------------------------------------------------

create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid,
  title text not null check (length(trim(title)) > 0),
  date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The course is optional: deleting it keeps the deadline. SET NULL is
  -- limited to course_id, or Postgres would null user_id too.
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete set null (course_id)
);

create index deadlines_user_date_idx on public.deadlines (user_id, date);
create index deadlines_course_id_idx on public.deadlines (course_id);

-- ---------------------------------------------------------------------------
-- lessons — Lesson, a recurring weekly lecture
-- ---------------------------------------------------------------------------

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

-- The calendar expands lessons per weekday for every visible day.
create index lessons_user_weekday_idx on public.lessons (user_id, weekday);
create index lessons_course_id_idx on public.lessons (course_id);

-- ---------------------------------------------------------------------------
-- personal_tasks — PersonalTask ("promemoria")
-- ---------------------------------------------------------------------------

create table public.personal_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  date date not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index personal_tasks_user_date_idx on public.personal_tasks (user_id, date);

-- ---------------------------------------------------------------------------
-- study_sessions — StudySession
-- ---------------------------------------------------------------------------

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- No exam_id column: StudySession.examId is always the topic's exam, and
  -- storing it twice is how the two drift apart. Join through topics.
  topic_id uuid not null,
  title text not null,
  date date not null,
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  status text not null default 'planned' check (status in ('planned', 'done', 'skipped')),
  -- v2 end-of-session self-rating ("quanto ti senti sicuro?"), optional.
  -- Only a finished session can carry one: reopening must clear it.
  rating smallint check (rating between 1 and 5),
  -- Real minutes spent, for Profilo's "Tempo di studio" week bars; the
  -- planned duration_minutes says nothing about what actually happened.
  actual_minutes integer check (actual_minutes >= 0),
  completed_at timestamptz,
  -- "Skip, don't delete": the replacement session points back at the one
  -- that was skipped, so "Sessione spostata" can say from where to where.
  rescheduled_from uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (rating is null or status = 'done'),
  check ((status = 'done') = (completed_at is not null)),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade,
  foreign key (rescheduled_from, user_id) references public.study_sessions (id, user_id)
    on delete set null (rescheduled_from)
);

-- Home, Agenda and Calendario all read "my sessions in this date range".
create index study_sessions_user_date_idx on public.study_sessions (user_id, date);
-- The study streak counts the day a session was *completed*, not the day it
-- was planned for, so it needs its own index on completed_at.
create index study_sessions_user_completed_idx on public.study_sessions (user_id, completed_at)
  where completed_at is not null;
-- Scheda argomento lists the sessions of one topic.
create index study_sessions_topic_id_idx on public.study_sessions (topic_id);
create index study_sessions_rescheduled_from_idx on public.study_sessions (rescheduled_from);

-- ---------------------------------------------------------------------------
-- quiz_attempts — one finished quiz. Questions themselves stay in the AI
-- cache (they are regenerated each time); only the outcome is history.
-- ---------------------------------------------------------------------------

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic_id uuid not null,
  question_count smallint not null check (question_count between 1 and 50),
  correct_count smallint not null,
  mastery_before smallint not null check (mastery_before between 0 and 4),
  mastery_after smallint not null check (mastery_after between 0 and 4),
  created_at timestamptz not null default now(),
  check (correct_count between 0 and question_count),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade
);

create index quiz_attempts_topic_created_idx on public.quiz_attempts (topic_id, created_at desc);
create index quiz_attempts_user_id_idx on public.quiz_attempts (user_id);

-- ---------------------------------------------------------------------------
-- materials — study material and its AI analysis (MaterialAnalysis).
-- Today only pasted text exists; the other kinds are listed so PDF/audio/
-- video/link can land without another migration on the enum.
-- ---------------------------------------------------------------------------

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Both optional: a material can be added first and filed later
  -- ("da riordinare" on the v2 Home).
  exam_id uuid,
  topic_id uuid,
  kind text not null default 'text' check (kind in ('text', 'pdf', 'audio', 'video', 'link')),
  title text not null check (length(trim(title)) > 0),
  -- Exactly one source, depending on kind: pasted text, a link, or a file in
  -- Supabase Storage (path only; the bytes never live in Postgres).
  source_text text,
  source_url text,
  storage_path text,
  -- The analysis is optional (a material can be saved before Gemini reads
  -- it), but all-or-nothing: summary and difficulty arrive together.
  summary text,
  key_topics text[] not null default '{}',
  -- v2 shows 5 levels (1-5); today's MaterialAnalysis.estimatedDifficulty is 0-4.
  difficulty smallint check (difficulty between 1 and 5),
  -- Set when the student files the material; null = still "da riordinare".
  organized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind = 'text' and source_text is not null and length(source_text) >= 20)
    or (kind = 'link' and source_url is not null)
    or (kind in ('pdf', 'audio', 'video') and storage_path is not null)
  ),
  check ((summary is null) = (difficulty is null)),
  -- Deleting the exam or topic un-files the material instead of losing it.
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete set null (exam_id),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete set null (topic_id)
);

create index materials_exam_created_idx on public.materials (exam_id, created_at desc);
create index materials_topic_id_idx on public.materials (topic_id);
create index materials_user_id_idx on public.materials (user_id);
-- countUnorganizedMaterials on Home.
create index materials_unorganized_idx on public.materials (user_id) where organized_at is null;

-- ---------------------------------------------------------------------------
-- aurey_threads / aurey_messages — AureyThread, AureyMessage.
-- v2 adds topic-scoped conversations next to global, exam and session.
-- ---------------------------------------------------------------------------

create table public.aurey_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scope text not null check (scope in ('global', 'exam', 'topic', 'session')),
  exam_id uuid,
  topic_id uuid,
  session_id uuid,
  created_at timestamptz not null default now(),
  -- Last message time: the thread list is ordered by it.
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- The scope names exactly one target (none for global).
  check (
    (scope = 'global' and num_nonnulls(exam_id, topic_id, session_id) = 0)
    or (scope = 'exam' and exam_id is not null and num_nonnulls(topic_id, session_id) = 0)
    or (scope = 'topic' and topic_id is not null and num_nonnulls(exam_id, session_id) = 0)
    or (scope = 'session' and session_id is not null and num_nonnulls(exam_id, topic_id) = 0)
  ),
  -- One thread per scope, as the local Record<scope, thread> guarantees
  -- today. NULLS NOT DISTINCT makes "one global thread" hold too.
  unique nulls not distinct (user_id, scope, exam_id, topic_id, session_id),
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete cascade,
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade,
  foreign key (session_id, user_id) references public.study_sessions (id, user_id) on delete cascade
);

create index aurey_threads_exam_id_idx on public.aurey_threads (exam_id);
create index aurey_threads_topic_id_idx on public.aurey_threads (topic_id);
create index aurey_threads_session_id_idx on public.aurey_threads (session_id);

create table public.aurey_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  thread_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  -- 'streaming' is never synced in practice, but an interrupted reply is
  -- saved as-is and must stay representable.
  status text not null default 'done' check (status in ('streaming', 'done', 'error')),
  -- AureySource[], AureyActionArgs, AureySuggestedRoute: shapes owned by the
  -- server's tool definitions (server/lib/aurey/actions.ts), so jsonb rather
  -- than columns that would need a migration per new action.
  sources jsonb,
  action jsonb,
  suggested_route jsonb,
  -- Thumbs up/down, was the separate aureyMessageFeedback map.
  feedback text check (feedback in ('useful', 'not-useful')),
  created_at timestamptz not null default now(),
  foreign key (thread_id, user_id) references public.aurey_threads (id, user_id) on delete cascade
);

create index aurey_messages_thread_created_idx on public.aurey_messages (thread_id, created_at);
create index aurey_messages_user_id_idx on public.aurey_messages (user_id);

-- AureyActionLogEntry — backs "Annulla ultima azione".
create table public.aurey_action_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null
    check (type in ('add_exam', 'add_topic', 'move_session', 'start_session', 'create_reminder')),
  summary text not null,
  -- { kind: 'move_session', sessionId, fromDate } | { kind: 'create_reminder', taskId }
  undo jsonb,
  undone boolean not null default false,
  performed_at timestamptz not null default now()
);

create index aurey_action_log_user_performed_idx on public.aurey_action_log (user_id, performed_at desc);

-- Daily message count per user. Written only by the server with the
-- service role (which bypasses RLS); the app may read it to show the
-- remaining messages. Replaces the per-installId counter once accounts exist.
create table public.aurey_daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  message_count integer not null default 0 check (message_count >= 0),
  primary key (user_id, day)
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger courses_set_updated_at before update on public.courses
  for each row execute function public.set_updated_at();
create trigger exams_set_updated_at before update on public.exams
  for each row execute function public.set_updated_at();
create trigger topics_set_updated_at before update on public.topics
  for each row execute function public.set_updated_at();
create trigger deadlines_set_updated_at before update on public.deadlines
  for each row execute function public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
  for each row execute function public.set_updated_at();
create trigger personal_tasks_set_updated_at before update on public.personal_tasks
  for each row execute function public.set_updated_at();
create trigger study_sessions_set_updated_at before update on public.study_sessions
  for each row execute function public.set_updated_at();
create trigger materials_set_updated_at before update on public.materials
  for each row execute function public.set_updated_at();
create trigger aurey_threads_set_updated_at before update on public.aurey_threads
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- `(select auth.uid())` instead of a bare auth.uid(): Postgres evaluates it
-- once per statement instead of once per row.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.exams enable row level security;
alter table public.topics enable row level security;
alter table public.deadlines enable row level security;
alter table public.lessons enable row level security;
alter table public.personal_tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.materials enable row level security;
alter table public.aurey_threads enable row level security;
alter table public.aurey_messages enable row level security;
alter table public.aurey_action_log enable row level security;
alter table public.aurey_daily_usage enable row level security;

create policy "own rows" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.courses for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.exams for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.topics for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.deadlines for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.lessons for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.personal_tasks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.study_sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.quiz_attempts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.materials for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.aurey_threads for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.aurey_messages for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.aurey_action_log for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Read-only for the student: if the app could write it, the daily limit
-- would be a suggestion.
create policy "read own usage" on public.aurey_daily_usage for select to authenticated
  using ((select auth.uid()) = user_id);
