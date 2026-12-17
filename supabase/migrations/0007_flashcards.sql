-- Flashcard decks and cards with per-card spaced-repetition state (SM-2).
-- The scheduling state lives on the card itself: one row per card, updated in place after each review.
-- A review history table is deliberately left out until a screen needs it (streaks, retention charts).
-- Run it in the Supabase SQL editor.

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- A deck usually belongs to a topic, so its due cards can feed that topic's mastery and the daily plan.
  topic_id uuid,
  -- Set when the cards were generated from an uploaded material.
  material_id uuid,
  title text not null check (length(trim(title)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade
);

create index decks_user_id_idx on public.decks (user_id);
create index decks_topic_id_idx on public.decks (topic_id);

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid not null,
  front text not null check (length(trim(front)) > 0),
  back text not null check (length(trim(back)) > 0),
  -- Optional AI-written explanation shown after the answer.
  explanation text,
  -- SM-2 state. A new card is due immediately.
  ease real not null default 2.5 check (ease >= 1.3),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  due_date date not null default current_date,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (deck_id, user_id) references public.decks (id, user_id) on delete cascade
);

-- "What is due today" is the hot query: per user, by due date.
create index flashcards_user_due_idx on public.flashcards (user_id, due_date);
create index flashcards_deck_id_idx on public.flashcards (deck_id);

create trigger decks_set_updated_at before update on public.decks
  for each row execute function public.set_updated_at();
create trigger flashcards_set_updated_at before update on public.flashcards
  for each row execute function public.set_updated_at();

alter table public.decks enable row level security;
alter table public.flashcards enable row level security;

create policy "own rows" on public.decks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.flashcards for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
