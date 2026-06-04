# Stride42 PRD — Production v2

## Vision
AI-powered running coach for first-time half (21.1km) and full (42.195km) marathoners.
**Differentiator**: Adaptive, deeply personalized coaching that rewrites the plan based on every run, fatigue score, recovery score, injury, and pace progression.

## Tech Stack
- **Frontend**: Expo (React Native + RN Web), Expo Router, TypeScript
- **Backend**: FastAPI (Python) for AI endpoints
- **Database**: Supabase (PostgreSQL + Auth + RLS) — code ready, awaiting credentials
- **AI**: Emergent LLM key (OpenAI gpt-4o) via `emergentintegrations`, modular `make_chat()` for easy provider swap
- **Local persistence**: AsyncStorage (`@/src/utils/storage`) when Supabase unconfigured (demo mode)

## v2 Production Upgrades
1. **Context-Aware Coach Stride** — Every chat passes age, gender, weekly mileage, longest run, pace, injuries, recent runs, plan progress. Verified: coach references "your 3km/week" and "history of shin splints" in replies.
2. **Today's Coach Brief** — AI-generated daily brief on dashboard, references streak + plan week + recovery + injury risk.
3. **4-pillar Race Readiness** — Consistency, Endurance, Recovery, Injury Resilience with per-pillar progress bars + overall score.
4. **Enhanced Race Predictor** — Riegel formula + mileage/long-run adjustments, with confidence level (low/medium/high).
5. **Injury Risk Engine** — Computes LOW / MODERATE / HIGH from pain reports, recovery trends, mileage spikes (10% rule), fatigue. Displays contributing factors + tailored recommendation.
6. **Weekly Performance Report** — Total distance, runs, longest, avg pace, recovery, trend vs prev week, warnings.
7. **Smart Run Validation** — Detects unrealistic pace improvements / distance jumps, warns user (allows override).
8. **Plan Adjustment Explanation Cards** — Adapt endpoint shows trigger, reasoning, exact mileage % changes, extra rest days, motivational message.
9. **Lifetime Stats + Personal Records** — Total runs, total km, hours, longest, fastest pace, avg pace, PRs at 5K/10K/15K/Half/Full.
10. **Gamification** — 12 badges (distance milestones + 50/100/500km lifetime + 7-day & 30-day streaks + 4-week consistency + speedster) with auto-detection. Daily and weekly streak tracking.
11. **Running Level Badge** — Derived from data (New Runner → Beginner → 5K Runner → Half-Trained → Marathon Ready).
12. **Premium Feature Gating** — UI ready with checkmark list (no payment yet).
13. **Polished Empty States** — "Your marathon journey starts here" instead of blank stats.

## Backend API
- `GET /api/` health + config status
- `POST /api/plan/generate` AI plan from profile
- `POST /api/plan/adapt` AI adjustments based on runs/injuries/missed workouts
- `POST /api/coach/chat-sync` and `/coach/chat` (SSE stream) — deeply context-aware
- `POST /api/coach/brief` daily coach brief
- `POST /api/predict/race-times` Riegel predictions
- `GET /api/injuries/guides` injury hub content

## Database Schema (Supabase)
File: `/app/backend/supabase_schema.sql`
Tables: profiles, training_plans, workouts, completed_runs, ai_adjustments, achievements, injury_reports, notifications, coach_messages — all with RLS policies.

## Demo Mode
- App is fully functional locally when `EXPO_PUBLIC_SUPABASE_URL` is the placeholder
- Auth, plan, runs, achievements, coach history all stored in AsyncStorage
- Banner indicates demo mode
- Auto-switches to Supabase when real credentials are added

## What's NOT Built (deferred per user instruction)
- Stripe payments (UI ready, gating works, no checkout)
- Push notifications (table schema exists, in-app only for now)
- Social features
- GPS / map tracking during runs

## To Activate Supabase
1. Run `/app/backend/supabase_schema.sql` in Supabase SQL Editor
2. Replace placeholders in `/app/frontend/.env` + `/app/backend/.env`
3. Restart services
4. For Google sign-in: enable Google provider in Supabase Auth → Providers
