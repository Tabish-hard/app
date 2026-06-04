// API client for Stride42 backend (AI endpoints).
import type { UserProfile, CompletedRun, TrainingPlan } from "./types";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${path} failed (${res.status}): ${text}`);
  }
  return res.json();
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`);
  if (!res.ok) throw new Error(`API ${path} failed`);
  return res.json();
}

export const api = {
  generatePlan: (profile: UserProfile) =>
    postJson<{ plan: TrainingPlan }>("/plan/generate", { profile }),

  adaptPlan: (input: {
    profile: UserProfile;
    current_plan: TrainingPlan;
    recent_runs: CompletedRun[];
    missed_workouts: number;
    active_injuries: string[];
    week_number: number;
  }) => postJson<any>("/plan/adapt", input),

  coachChatSync: (input: {
    session_id: string;
    message: string;
    profile?: UserProfile;
    recent_runs?: CompletedRun[];
    current_plan_summary?: string;
  }) => postJson<{ reply: string }>("/coach/chat-sync", input),

  coachBrief: (input: {
    profile: UserProfile;
    todays_workout?: any;
    recovery_status?: number;
    injury_risk_level?: string;
    recent_runs?: CompletedRun[];
    current_week?: number;
    total_weeks?: number;
    streak_days?: number;
  }) => postJson<{ brief: string }>("/coach/brief", input),

  predictRaceTimes: (recent_runs: CompletedRun[]) =>
    postJson<{
      predictions: {
        "5k_seconds": number;
        "10k_seconds": number;
        half_seconds: number;
        full_seconds: number;
      } | null;
      based_on?: { distance_km: number; duration_seconds: number; date: string };
      message?: string;
    }>("/predict/race-times", { recent_runs }),

  getInjuryGuides: () =>
    getJson<{
      guides: Record<
        string,
        { title: string; summary: string; actions: string[] }
      >;
    }>("/injuries/guides"),

  health: () => getJson<{ ok: boolean }>("/health"),
};
