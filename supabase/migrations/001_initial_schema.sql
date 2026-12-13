-- Bizu Tracker - Initial Schema & RLS Policies
-- Enable updated_at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- 1. Exams (Concursos / Editais)
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  exam_board text not null default '',
  position text not null default '',
  exam_date date,
  scoring_system text not null default 'multiple_choice' check (scoring_system in ('multiple_choice', 'right_minus_wrong')),
  weekly_hours_goal numeric(5,1) not null default 20,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_exams_user_id on public.exams(user_id);

create trigger set_exams_updated_at
  before update on public.exams
  for each row execute function public.handle_updated_at();

-- 2. Subjects (Disciplinas do Edital)
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#6366f1',
  weight numeric(4,2) not null default 1.0 check (weight > 0),
  questions_count integer not null default 10 check (questions_count >= 0),
  proficiency_level smallint not null default 2 check (proficiency_level between 1 and 5),
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_subjects_user_id on public.subjects(user_id);
create index idx_subjects_exam_id on public.subjects(exam_id);

create trigger set_subjects_updated_at
  before update on public.subjects
  for each row execute function public.handle_updated_at();

-- 3. Topics (Edital Verticalizado)
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code text not null default '',
  title text not null,
  theory_done boolean not null default false,
  review_done boolean not null default false,
  questions_done boolean not null default false,
  questions_attempted integer not null default 0 check (questions_attempted >= 0),
  questions_correct integer not null default 0 check (questions_correct >= 0),
  importance smallint not null default 2 check (importance between 1 and 3),
  notes text not null default '',
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_topics_user_id on public.topics(user_id);
create index idx_topics_subject_id on public.topics(subject_id);

create trigger set_topics_updated_at
  before update on public.topics
  for each row execute function public.handle_updated_at();

-- 4. Study Cycles (Ciclos de Estudos)
create table public.study_cycles (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Ciclo Principal',
  weekly_hours_goal numeric(5,1) not null default 20,
  block_duration_minutes integer not null default 60 check (block_duration_minutes between 15 and 240),
  current_round integer not null default 1 check (current_round >= 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_study_cycles_user_id on public.study_cycles(user_id);
create index idx_study_cycles_exam_id on public.study_cycles(exam_id);

create trigger set_study_cycles_updated_at
  before update on public.study_cycles
  for each row execute function public.handle_updated_at();

-- 5. Cycle Blocks (Blocos Ordenados do Ciclo)
create table public.cycle_blocks (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.study_cycles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  order_index integer not null default 0,
  target_minutes integer not null default 60 check (target_minutes > 0),
  completed_minutes integer not null default 0 check (completed_minutes >= 0),
  focus_hint text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_cycle_blocks_user_id on public.cycle_blocks(user_id);
create index idx_cycle_blocks_cycle_id on public.cycle_blocks(cycle_id);
create index idx_cycle_blocks_subject_id on public.cycle_blocks(subject_id);

create trigger set_cycle_blocks_updated_at
  before update on public.cycle_blocks
  for each row execute function public.handle_updated_at();

-- 6. Study Sessions (Histórico do Cronômetro e Questões)
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  cycle_block_id uuid references public.cycle_blocks(id) on delete set null,
  study_type text not null default 'theory' check (study_type in ('theory', 'questions', 'review', 'flashcards', 'simulado')),
  duration_seconds integer not null check (duration_seconds >= 0),
  questions_attempted integer not null default 0 check (questions_attempted >= 0),
  questions_correct integer not null default 0 check (questions_correct >= 0),
  questions_blank integer not null default 0 check (questions_blank >= 0),
  notes text not null default '',
  studied_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_study_sessions_user_studied_at on public.study_sessions(user_id, studied_at desc);
create index idx_study_sessions_exam_id on public.study_sessions(exam_id);
create index idx_study_sessions_subject_id on public.study_sessions(subject_id);
create index idx_study_sessions_topic_id on public.study_sessions(topic_id);
create index idx_study_sessions_cycle_block_id on public.study_sessions(cycle_block_id);

-- 7. Question Summaries / Bizuário (Resumos por Questões e Caderno de Erros)
create table public.question_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  exam_board text not null default '',
  question_statement text not null,
  error_reason text not null default 'theory_gap' check (error_reason in ('theory_gap', 'trap', 'law_text', 'jurisprudence', 'attention')),
  bizu_summary text not null,
  key_rule text not null default '',
  mastered boolean not null default false,
  review_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_question_summaries_user_id on public.question_summaries(user_id);
create index idx_question_summaries_exam_id on public.question_summaries(exam_id);
create index idx_question_summaries_subject_id on public.question_summaries(subject_id);
create index idx_question_summaries_topic_id on public.question_summaries(topic_id);

create trigger set_question_summaries_updated_at
  before update on public.question_summaries
  for each row execute function public.handle_updated_at();

-- 8. Flashcards (Repetição Espaçada SM-2)
create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  question_summary_id uuid references public.question_summaries(id) on delete set null,
  front text not null,
  back text not null,
  ease_factor numeric(4,2) not null default 2.50 check (ease_factor >= 1.30),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  next_review_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  last_rating smallint check (last_rating between 1 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_flashcards_user_next_review on public.flashcards(user_id, next_review_at);
create index idx_flashcards_exam_id on public.flashcards(exam_id);
create index idx_flashcards_subject_id on public.flashcards(subject_id);
create index idx_flashcards_topic_id on public.flashcards(topic_id);
create index idx_flashcards_question_summary_id on public.flashcards(question_summary_id);

create trigger set_flashcards_updated_at
  before update on public.flashcards
  for each row execute function public.handle_updated_at();

-- Enable Row Level Security on all tables
alter table public.exams enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.study_cycles enable row level security;
alter table public.cycle_blocks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.question_summaries enable row level security;
alter table public.flashcards enable row level security;

-- RLS Policies using (select auth.uid()) = user_id and TO authenticated
create policy "exams_select_own" on public.exams for select to authenticated using ((select auth.uid()) = user_id);
create policy "exams_insert_own" on public.exams for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "exams_update_own" on public.exams for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "exams_delete_own" on public.exams for delete to authenticated using ((select auth.uid()) = user_id);

create policy "subjects_select_own" on public.subjects for select to authenticated using ((select auth.uid()) = user_id);
create policy "subjects_insert_own" on public.subjects for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "subjects_update_own" on public.subjects for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "subjects_delete_own" on public.subjects for delete to authenticated using ((select auth.uid()) = user_id);

create policy "topics_select_own" on public.topics for select to authenticated using ((select auth.uid()) = user_id);
create policy "topics_insert_own" on public.topics for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "topics_update_own" on public.topics for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "topics_delete_own" on public.topics for delete to authenticated using ((select auth.uid()) = user_id);

create policy "study_cycles_select_own" on public.study_cycles for select to authenticated using ((select auth.uid()) = user_id);
create policy "study_cycles_insert_own" on public.study_cycles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "study_cycles_update_own" on public.study_cycles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "study_cycles_delete_own" on public.study_cycles for delete to authenticated using ((select auth.uid()) = user_id);

create policy "cycle_blocks_select_own" on public.cycle_blocks for select to authenticated using ((select auth.uid()) = user_id);
create policy "cycle_blocks_insert_own" on public.cycle_blocks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cycle_blocks_update_own" on public.cycle_blocks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cycle_blocks_delete_own" on public.cycle_blocks for delete to authenticated using ((select auth.uid()) = user_id);

create policy "study_sessions_select_own" on public.study_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "study_sessions_insert_own" on public.study_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "study_sessions_update_own" on public.study_sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "study_sessions_delete_own" on public.study_sessions for delete to authenticated using ((select auth.uid()) = user_id);

create policy "question_summaries_select_own" on public.question_summaries for select to authenticated using ((select auth.uid()) = user_id);
create policy "question_summaries_insert_own" on public.question_summaries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "question_summaries_update_own" on public.question_summaries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "question_summaries_delete_own" on public.question_summaries for delete to authenticated using ((select auth.uid()) = user_id);

create policy "flashcards_select_own" on public.flashcards for select to authenticated using ((select auth.uid()) = user_id);
create policy "flashcards_insert_own" on public.flashcards for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "flashcards_update_own" on public.flashcards for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "flashcards_delete_own" on public.flashcards for delete to authenticated using ((select auth.uid()) = user_id);

-- Explicit Data API permissions for authenticated role
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
