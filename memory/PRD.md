# Stride42 PRD

## Vision
AI-powered running coach for first-time half (21.1km) and full (42.195km) marathoners.
Differentiator: **adaptive coaching** — the plan rewrites itself based on runs, fatigue, recovery, injuries, and pace progress.

## Tech Stack
- **Frontend**: Expo (React Native + RN Web), Expo Router, TypeScript
- **Backend**: FastAPI (Python) for AI endpoints
- **Database**: Supabase (PostgreSQL + Auth + RLS) — code ready, awaiting credentials
- **AI**: Emergent LLM key (OpenAI gpt-4o) via `emergentintegrations`, modular for easy provider swap
- **Local persistence**: AsyncStorage + `expo-secure-store` (demo mode when Supabase unconfigured)

## Implemented Features (MVP)
1. **Landing page** — hero, features, success roadmap, testimonials, pricing, FAQ
2. **Auth** — Email/password + Google sign-in (Supabase Auth + local demo fallback)
3. **Onboarding** — 5-step flow: personal, experience, availability, goals, health
4. **Adaptive AI training plan generator** — produces full week-by-week JSON plan
5. **Dashboard** — today's workout, race readiness ring, weekly mileage, streak, recent runs, badges
6. **Training plan view** — week-by-week, type-coded workouts, "Analyze & Adapt" button
7. **Run logging** — distance, duration, effort, post-run check-in (difficulty, energy, recovery, pain)
8. **Coach Stride chat** — context-aware AI coach using profile + recent runs + plan
9. **Race predictor** — Riegel formula at 5K/10K/half/full
10. **Achievements system** — 8 badges from First Run → First Marathon
11. **Injury Prevention Hub** — guidance for shin splints, runner's knee, Achilles, IT band
12. **Premium tier UI** — feature gating ready (no payments yet)
13. **Streaks** — auto-computed from logged runs
14. **In-app notification architecture** — schema in place

## Backend API Endpoints
- `GET /api/` — health + config status
- `GET /api/health`
- `POST /api/plan/generate` — AI plan from profile
- `POST /api/plan/adapt` — AI analyzes runs and returns adjustments
- `POST /api/coach/chat` (SSE stream) + `/api/coach/chat-sync` (sync fallback)
- `POST /api/predict/race-times` — Riegel formula
- `GET /api/injuries/guides` — static injury guidance content

## Database Schema (Supabase)
File: `/app/backend/supabase_schema.sql`
Tables: profiles, training_plans, workouts, completed_runs, ai_adjustments,
achievements, injury_reports, notifications, coach_messages
All tables have Row Level Security policies (user can only see own data).
Auto-creates profile row on signup via trigger.

## What's NOT Built (deferred)
- Stripe / payment integration (premium UI is ready, just no payment)
- Push notifications (architecture ready, in-app only for MVP)
- Real-time Supabase subscriptions on data tables
- Social features (sharing runs, leaderboards)
- Map / GPS tracking during runs

## Setup Instructions for Live Supabase
1. Create Supabase project at https://supabase.com
2. Run `/app/backend/supabase_schema.sql` in the SQL Editor
3. Replace placeholders in `/app/frontend/.env`:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
4. Replace placeholders in `/app/backend/.env`:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
5. Restart the expo + backend services
6. For Google sign-in: enable Google provider in Supabase Auth → Providers

## Differentiator: Adaptive Coaching
- `POST /api/plan/adapt` accepts recent runs, missed workouts, injuries → returns reasoning + adjustments
- Triggers: missed workouts (reduce 15-20%), pain (skip quality, recover), fatigue (drop intensity),
  pace improvement (slight increase), active injuries (cut 30%+, no tempo)
- Surfaced in Training tab as "Analyze & Adapt My Plan" button
