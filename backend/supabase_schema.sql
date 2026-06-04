-- Stride42 Database Schema
-- Run this in your Supabase SQL Editor to create all tables.
-- Row Level Security (RLS) ensures each user can only access their own data.

-- ============================================================================
-- 1. PROFILES (extends auth.users)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  age int,
  gender text,
  height_cm numeric,
  weight_kg numeric,
  -- Running experience
  longest_run_km numeric default 0,
  weekly_mileage_km numeric default 0,
  avg_pace_min_per_km numeric,
  fastest_5k_seconds int,
  fastest_10k_seconds int,
  previous_half boolean default false,
  previous_full boolean default false,
  -- Availability
  days_per_week int default 3,
  preferred_days text[] default '{}',
  long_run_day text default 'sunday',
  -- Goals
  goal_race text default 'half',         -- 'half' | 'full'
  target_race_date date,
  goal_time_seconds int,
  -- Health
  injury_history text,
  current_injuries text,
  fitness_level text default 'beginner',  -- 'beginner' | 'intermediate' | 'advanced'
  -- Meta
  is_premium boolean default false,
  onboarded boolean default false,
  current_streak int default 0,
  longest_streak int default 0,
  race_readiness_score int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================================
-- 2. TRAINING PLANS
-- ============================================================================
create table if not exists public.training_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_race text not null,             -- 'half' | 'full'
  target_date date,
  start_date date default current_date,
  total_weeks int not null,
  current_week int default 1,
  status text default 'active',        -- 'active' | 'paused' | 'completed'
  plan_json jsonb not null,            -- AI-generated full plan
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================================
-- 3. WORKOUTS (scheduled sessions)
-- ============================================================================
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid references public.training_plans (id) on delete cascade,
  week_number int not null,
  day_of_week text not null,           -- 'monday'..'sunday'
  scheduled_date date,
  workout_type text not null,          -- 'easy' | 'long' | 'tempo' | 'interval' | 'recovery' | 'rest'
  distance_km numeric,
  duration_min int,
  pace_target text,
  description text,
  notes text,
  status text default 'pending',       -- 'pending' | 'completed' | 'skipped'
  completed_run_id uuid,
  created_at timestamptz default now()
);

-- ============================================================================
-- 4. COMPLETED RUNS (logged runs)
-- ============================================================================
create table if not exists public.completed_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete set null,
  run_date date not null default current_date,
  distance_km numeric not null,
  duration_seconds int not null,
  pace_min_per_km numeric,
  effort int,                          -- 1-10
  notes text,
  -- Post-run check-in
  difficulty int,                      -- 1-10
  pain_reported boolean default false,
  pain_location text,
  energy_level int,                    -- 1-10
  recovery_status int,                 -- 1-10
  created_at timestamptz default now()
);

-- ============================================================================
-- 5. AI ADJUSTMENTS (audit log of adaptive coaching changes)
-- ============================================================================
create table if not exists public.ai_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid references public.training_plans (id) on delete cascade,
  trigger_type text not null,          -- 'missed_workout' | 'fatigue' | 'injury' | 'pace_improvement' | 'manual'
  reasoning text,
  changes_json jsonb,
  created_at timestamptz default now()
);

-- ============================================================================
-- 6. ACHIEVEMENTS / MILESTONES
-- ============================================================================
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_code text not null,            -- 'first_run' | 'first_5k' | 'first_10k' | 'first_15k' | 'first_half' | 'first_25k' | 'first_30k' | 'first_full'
  title text not null,
  description text,
  earned_at timestamptz default now(),
  unique (user_id, badge_code)
);

-- ============================================================================
-- 7. INJURY REPORTS
-- ============================================================================
create table if not exists public.injury_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  injury_type text not null,           -- 'shin_splints' | 'runners_knee' | 'achilles' | 'it_band' | 'other'
  severity int,                        -- 1-10
  notes text,
  active boolean default true,
  reported_at timestamptz default now(),
  resolved_at timestamptz
);

-- ============================================================================
-- 8. NOTIFICATIONS (in-app)
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,                  -- 'reminder' | 'achievement' | 'coach_message' | 'plan_update'
  title text not null,
  body text,
  read boolean default false,
  created_at timestamptz default now()
);

-- ============================================================================
-- 9. COACH MESSAGES (chat history with Coach Stride)
-- ============================================================================
create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,                  -- 'user' | 'assistant'
  content text not null,
  created_at timestamptz default now()
);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.training_plans enable row level security;
alter table public.workouts enable row level security;
alter table public.completed_runs enable row level security;
alter table public.ai_adjustments enable row level security;
alter table public.achievements enable row level security;
alter table public.injury_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.coach_messages enable row level security;

-- ============================================================================
-- RLS POLICIES — users can only access their own rows
-- ============================================================================
do $$
declare
  t text;
  tables text[] := array[
    'profiles', 'training_plans', 'workouts', 'completed_runs',
    'ai_adjustments', 'achievements', 'injury_reports',
    'notifications', 'coach_messages'
  ];
  user_col text;
begin
  foreach t in array tables loop
    user_col := case when t = 'profiles' then 'id' else 'user_id' end;

    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);

    execute format(
      'create policy "%s_select_own" on public.%I for select to authenticated using (auth.uid() is not null and auth.uid() = %I)',
      t, t, user_col
    );
    execute format(
      'create policy "%s_insert_own" on public.%I for insert to authenticated with check (auth.uid() is not null and auth.uid() = %I)',
      t, t, user_col
    );
    execute format(
      'create policy "%s_update_own" on public.%I for update to authenticated using (auth.uid() is not null and auth.uid() = %I) with check (auth.uid() is not null and auth.uid() = %I)',
      t, t, user_col, user_col
    );
    execute format(
      'create policy "%s_delete_own" on public.%I for delete to authenticated using (auth.uid() is not null and auth.uid() = %I)',
      t, t, user_col
    );
  end loop;
end $$;

-- ============================================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_workouts_user on public.workouts (user_id, scheduled_date);
create index if not exists idx_runs_user on public.completed_runs (user_id, run_date desc);
create index if not exists idx_notifications_user on public.notifications (user_id, read, created_at desc);
create index if not exists idx_coach_messages_user on public.coach_messages (user_id, created_at);
