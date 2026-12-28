-- Math → AI — Canonical Idempotent Postgres Schema with Strict Row Level Security (RLS)
-- Safe to run on fresh projects and safe to re-run to upgrade existing deployments.

create extension if not exists pgcrypto;

-- 1. Profiles (1-to-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  semester smallint not null default 5 check (semester between 1 and 8),
  explanation_mode text not null default 'balanced' check (explanation_mode in ('intuition', 'balanced', 'exam')),
  persona text not null default 'intuition_first' check (persona in ('intuition_first', 'builder', 'exam_sprint', 'pre_class')),
  symbol_comfort text not null default 'comfortable' check (symbol_comfort in ('anxious', 'comfortable', 'proof_ready')),
  last_concept_id text,
  setup_done boolean not null default false,
  learner_memory jsonb not null default '{}'::jsonb check (octet_length(learner_memory::text) <= 4096),
  updated_at timestamptz not null default now()
);

-- Additive upgrade columns for existing deployments
alter table public.profiles add column if not exists persona text not null default 'intuition_first';
alter table public.profiles add column if not exists symbol_comfort text not null default 'comfortable';
alter table public.profiles add column if not exists last_concept_id text;
alter table public.profiles add column if not exists setup_done boolean not null default false;
alter table public.profiles add column if not exists learner_memory jsonb not null default '{}'::jsonb;

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Auto-create profile row on new auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Concept Progress (Mastery Tags)
create table if not exists public.concept_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  status text not null check (status in ('refresh', 'getting_clear', 'solid')),
  updated_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

alter table public.concept_progress enable row level security;

drop policy if exists "Users can view own concept progress" on public.concept_progress;
create policy "Users can view own concept progress"
  on public.concept_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own concept progress" on public.concept_progress;
create policy "Users can insert own concept progress"
  on public.concept_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own concept progress" on public.concept_progress;
create policy "Users can update own concept progress"
  on public.concept_progress for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own concept progress" on public.concept_progress;
create policy "Users can delete own concept progress"
  on public.concept_progress for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Weak Prerequisite Queue
create table if not exists public.weak_prerequisites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  root_id text not null,
  source_quiz text not null default 'Readiness Check',
  created_at timestamptz not null default now(),
  unique (user_id, concept_id, root_id)
);

alter table public.weak_prerequisites enable row level security;

drop policy if exists "Users can view own weak prerequisites" on public.weak_prerequisites;
create policy "Users can view own weak prerequisites"
  on public.weak_prerequisites for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own weak prerequisites" on public.weak_prerequisites;
create policy "Users can insert own weak prerequisites"
  on public.weak_prerequisites for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own weak prerequisites" on public.weak_prerequisites;
create policy "Users can update own weak prerequisites"
  on public.weak_prerequisites for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own weak prerequisites" on public.weak_prerequisites;
create policy "Users can delete own weak prerequisites"
  on public.weak_prerequisites for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists weak_prerequisites_user_created_idx
  on public.weak_prerequisites (user_id, created_at desc);

-- 4. Concept Notes (Personal Breakdowns)
create table if not exists public.concept_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  body text not null check (char_length(body) <= 5000),
  updated_at timestamptz not null default now(),
  unique (user_id, concept_id)
);

alter table public.concept_notes enable row level security;

drop policy if exists "Users can view own concept notes" on public.concept_notes;
create policy "Users can view own concept notes"
  on public.concept_notes for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own concept notes" on public.concept_notes;
create policy "Users can insert own concept notes"
  on public.concept_notes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own concept notes" on public.concept_notes;
create policy "Users can update own concept notes"
  on public.concept_notes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own concept notes" on public.concept_notes;
create policy "Users can delete own concept notes"
  on public.concept_notes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Learner Mistakes (Synced Recollection Log)
create table if not exists public.learner_mistakes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  root_id text not null,
  question text not null,
  chosen_option text not null,
  correct_option text not null,
  thinking_error text not null,
  probable_assumption text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.learner_mistakes enable row level security;

drop policy if exists "Users can view own mistakes" on public.learner_mistakes;
create policy "Users can view own mistakes"
  on public.learner_mistakes for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own mistakes" on public.learner_mistakes;
create policy "Users can insert own mistakes"
  on public.learner_mistakes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own mistakes" on public.learner_mistakes;
create policy "Users can update own mistakes"
  on public.learner_mistakes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own mistakes" on public.learner_mistakes;
create policy "Users can delete own mistakes"
  on public.learner_mistakes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists learner_mistakes_user_created_idx
  on public.learner_mistakes (user_id, created_at desc);

-- 6. Readiness / Caliber Attempts
create table if not exists public.caliber_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  self_level text not null,
  score smallint not null,
  total smallint not null,
  tier_label text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

alter table public.caliber_attempts enable row level security;

drop policy if exists "Users can view own caliber attempts" on public.caliber_attempts;
create policy "Users can view own caliber attempts"
  on public.caliber_attempts for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can upsert own caliber attempts" on public.caliber_attempts;
create policy "Users can upsert own caliber attempts"
  on public.caliber_attempts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own caliber attempts" on public.caliber_attempts;
create policy "Users can update own caliber attempts"
  on public.caliber_attempts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 7. Role column for Admin Authoring (strictly 'student' or 'admin', never faculty)
alter table public.profiles
  add column if not exists role text not null default 'student'
  check (role in ('student', 'admin'));

-- Helper function for RLS admin checks (security definer, fixed search_path)
create or replace function public.is_admin(check_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = check_uid and role = 'admin'
  );
$$;

-- 8. Dynamic & Seeded Curriculum Concepts
create table if not exists public.concepts (
  id text primary key check (char_length(id) between 2 and 80),
  source text not null default 'seed' check (source in ('seed', 'admin', 'ai_generated')),
  status text not null default 'published' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  sem smallint not null default 1 check (sem between 1 and 7),
  domain text not null,
  title text not null check (char_length(title) between 2 and 140),
  summary text not null default '' check (char_length(summary) <= 600),
  payload jsonb not null default '{}'::jsonb check (octet_length(payload::text) <= 65536),
  updated_at timestamptz not null default now()
);

alter table public.concepts enable row level security;

drop policy if exists "Public can read published concepts" on public.concepts;
create policy "Public can read published concepts"
  on public.concepts for select
  to anon, authenticated
  using (status = 'published' or (select auth.uid()) = created_by or public.is_admin((select auth.uid())));

drop policy if exists "Authenticated users can insert draft AI concepts" on public.concepts;
create policy "Authenticated users can insert draft AI concepts"
  on public.concepts for insert
  to authenticated
  with check (
    (source = 'ai_generated' and status = 'draft' and (select auth.uid()) = created_by)
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Admins can update concepts" on public.concepts;
drop policy if exists "Admins and draft owners can update concepts" on public.concepts;
create policy "Admins and draft owners can update concepts"
  on public.concepts for update
  to authenticated
  using (
    public.is_admin((select auth.uid()))
    or (source = 'ai_generated' and status = 'draft' and (select auth.uid()) = created_by)
  )
  with check (
    public.is_admin((select auth.uid()))
    or (source = 'ai_generated' and status = 'draft' and (select auth.uid()) = created_by)
  );

drop policy if exists "Admins can delete concepts" on public.concepts;
create policy "Admins can delete concepts"
  on public.concepts for delete
  to authenticated
  using (public.is_admin((select auth.uid())));

-- 9. Adaptive Spaced Repetition Schedule (SM-2)
create table if not exists public.review_schedule (
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  ease_factor real not null default 2.5 check (ease_factor between 1.3 and 3.5),
  interval_days integer not null default 1 check (interval_days between 1 and 365),
  repetitions integer not null default 0 check (repetitions >= 0),
  due_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

alter table public.review_schedule enable row level security;

drop policy if exists "Users manage own review schedule" on public.review_schedule;
create policy "Users manage own review schedule"
  on public.review_schedule for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 10. Dynamic Quiz Attempt History
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  depth text not null default 'mixed' check (depth in ('intuition', 'derivation', 'code_debug', 'mixed')),
  score smallint not null check (score >= 0),
  total smallint not null check (total > 0),
  created_at timestamptz not null default now()
);

alter table public.quiz_attempts enable row level security;

drop policy if exists "Users manage own quiz attempts" on public.quiz_attempts;
create policy "Users manage own quiz attempts"
  on public.quiz_attempts for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create index if not exists quiz_attempts_user_created_idx
  on public.quiz_attempts (user_id, created_at desc);

-- 11. Server-Synced Agentic Tutor Conversations
create table if not exists public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  thread_key text not null check (char_length(thread_key) between 1 and 80),
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 8000),
  tool_trace jsonb not null default '[]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.tutor_messages enable row level security;

drop policy if exists "Users manage own tutor messages" on public.tutor_messages;
create policy "Users manage own tutor messages"
  on public.tutor_messages for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create index if not exists tutor_messages_user_thread_idx
  on public.tutor_messages (user_id, thread_key, created_at asc);

-- 12. Active Curated & Customized Study Track on Profiles
alter table public.profiles
  add column if not exists curated_track jsonb default null
  check (curated_track is null or octet_length(curated_track::text) <= 16384);

-- 13. Explicit Data API Privileges (RLS still strictly governs every row)
grant usage on schema public to anon, authenticated;
grant select on public.concepts to anon, authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.concept_progress,
  public.weak_prerequisites,
  public.concept_notes,
  public.learner_mistakes,
  public.caliber_attempts,
  public.review_schedule,
  public.quiz_attempts,
  public.tutor_messages
  to authenticated;
grant insert, update, delete on public.concepts to authenticated;
