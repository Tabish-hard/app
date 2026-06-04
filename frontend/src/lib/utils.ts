// Stride42 analytics & badge engine — production-grade.
import type { CompletedRun } from "./types";

// ============================================================================
// BADGES (12 total)
// ============================================================================
const BADGES = [
  { code: "first_run", title: "First Run", desc: "You started!", kind: "distance", min: 0.1 },
  { code: "first_5k", title: "First 5K", desc: "5km completed", kind: "distance", min: 5 },
  { code: "first_10k", title: "First 10K", desc: "10km completed", kind: "distance", min: 10 },
  { code: "first_half", title: "First Half", desc: "21.1km!", kind: "distance", min: 21 },
  { code: "first_full", title: "First Marathon", desc: "42.195km!", kind: "distance", min: 42 },
  { code: "total_50", title: "50K Lifetime", desc: "50km total run", kind: "total", min: 50 },
  { code: "total_100", title: "100K Club", desc: "100km total run", kind: "total", min: 100 },
  { code: "total_500", title: "500K Legend", desc: "500km total run", kind: "total", min: 500 },
  { code: "streak_7", title: "7-Day Streak", desc: "A week running", kind: "streak", min: 7 },
  { code: "streak_30", title: "30-Day Streak", desc: "A month strong", kind: "streak", min: 30 },
  { code: "consistent_4w", title: "4 Weeks Strong", desc: "4 weeks in a row", kind: "weekly_streak", min: 4 },
  { code: "speedster", title: "Speedster", desc: "Sub-5:00/km pace", kind: "pace", min: 5 },
] as const;

export function getBadgeMeta(code: string) {
  return BADGES.find((b) => b.code === code);
}
export function allBadges() {
  return BADGES;
}

export function computeEarnedBadges(runs: CompletedRun[]): string[] {
  if (!runs.length) return [];
  const maxKm = Math.max(...runs.map((r) => r.distance_km));
  const totalKm = runs.reduce((s, r) => s + r.distance_km, 0);
  const dailyStreak = streakFromRuns(runs);
  const weeklyStreak = weeklyCompletionStreak(runs);
  const bestPace = bestPaceMinPerKm(runs);

  const earned: string[] = [];
  for (const b of BADGES) {
    let ok = false;
    if (b.kind === "distance") ok = maxKm >= b.min;
    else if (b.kind === "total") ok = totalKm >= b.min;
    else if (b.kind === "streak") ok = dailyStreak >= b.min;
    else if (b.kind === "weekly_streak") ok = weeklyStreak >= b.min;
    else if (b.kind === "pace") ok = bestPace > 0 && bestPace <= b.min;
    if (ok) earned.push(b.code);
  }
  return earned;
}

// ============================================================================
// STREAKS
// ============================================================================
export function streakFromRuns(runs: { run_date: string }[]): number {
  if (!runs.length) return 0;
  const days = new Set(runs.map((r) => r.run_date));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.has(key)) streak++;
    else if (streak > 0 && i > 1) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function weeklyCompletionStreak(runs: { run_date: string }[]): number {
  if (!runs.length) return 0;
  // Count consecutive weeks (Mon-Sun) with at least one run, ending this week
  const weeks = new Set<string>();
  for (const r of runs) {
    const d = new Date(r.run_date);
    const day = (d.getDay() + 6) % 7; // Mon=0
    d.setDate(d.getDate() - day);
    weeks.add(d.toISOString().slice(0, 10));
  }
  let streak = 0;
  const cur = new Date();
  const dayOfWeek = (cur.getDay() + 6) % 7;
  cur.setDate(cur.getDate() - dayOfWeek);
  for (let i = 0; i < 52; i++) {
    if (weeks.has(cur.toISOString().slice(0, 10))) streak++;
    else if (streak > 0) break;
    cur.setDate(cur.getDate() - 7);
  }
  return streak;
}

// ============================================================================
// PACE / DISTANCE HELPERS
// ============================================================================
export function bestPaceMinPerKm(runs: CompletedRun[]): number {
  const paces = runs.filter((r) => r.distance_km >= 3 && r.duration_seconds > 0)
    .map((r) => r.duration_seconds / r.distance_km / 60);
  return paces.length ? Math.min(...paces) : 0;
}

export function avgPaceMinPerKm(runs: CompletedRun[]): number {
  const valid = runs.filter((r) => r.distance_km > 0 && r.duration_seconds > 0);
  if (!valid.length) return 0;
  const totalKm = valid.reduce((s, r) => s + r.distance_km, 0);
  const totalSec = valid.reduce((s, r) => s + r.duration_seconds, 0);
  return totalSec / totalKm / 60;
}

export function formatPace(secondsPerKm: number | null | undefined): string {
  if (!secondsPerKm || secondsPerKm <= 0) return "—";
  const m = Math.floor(secondsPerKm / 60);
  const s = Math.round(secondsPerKm % 60);
  return `${m}:${s.toString().padStart(2, "0")}/km`;
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (!totalSeconds || totalSeconds <= 0) return "0:00";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function paceFromRun(distanceKm: number, durationSeconds: number): number {
  if (!distanceKm || distanceKm <= 0) return 0;
  return durationSeconds / distanceKm;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// ============================================================================
// LIFETIME STATS
// ============================================================================
export interface LifetimeStats {
  totalRuns: number;
  totalKm: number;
  totalHours: number;
  longestRunKm: number;
  fastestPaceMinPerKm: number;
  avgPaceMinPerKm: number;
}

export function lifetimeStats(runs: CompletedRun[]): LifetimeStats {
  return {
    totalRuns: runs.length,
    totalKm: runs.reduce((s, r) => s + r.distance_km, 0),
    totalHours: runs.reduce((s, r) => s + r.duration_seconds, 0) / 3600,
    longestRunKm: runs.length ? Math.max(...runs.map((r) => r.distance_km)) : 0,
    fastestPaceMinPerKm: bestPaceMinPerKm(runs),
    avgPaceMinPerKm: avgPaceMinPerKm(runs),
  };
}

// Personal records at common distances (best time at each distance band)
export interface PR {
  distance: string;
  km: number;
  seconds: number;
  date: string;
}

export function personalRecords(runs: CompletedRun[]): PR[] {
  const bands = [
    { distance: "5K", km: 5, tol: 0.5 },
    { distance: "10K", km: 10, tol: 0.8 },
    { distance: "15K", km: 15, tol: 1 },
    { distance: "Half", km: 21.1, tol: 1 },
    { distance: "Full", km: 42.195, tol: 1.5 },
  ];
  const out: PR[] = [];
  for (const b of bands) {
    const candidates = runs.filter((r) => Math.abs(r.distance_km - b.km) <= b.tol);
    if (candidates.length) {
      const best = candidates.reduce((a, c) => (c.duration_seconds < a.duration_seconds ? c : a));
      out.push({ distance: b.distance, km: best.distance_km, seconds: best.duration_seconds, date: best.run_date });
    }
  }
  return out;
}

// ============================================================================
// READINESS BREAKDOWN (4 pillars)
// ============================================================================
export interface ReadinessBreakdown {
  overall: number;
  consistency: number;     // training regularity
  endurance: number;       // long-run progression
  recovery: number;        // recent recovery scores
  injuryRisk: number;      // 0 = no risk, 100 = high risk (inverted for display)
}

export function computeReadinessBreakdown(opts: {
  runs: CompletedRun[];
  targetRaceKm: number;
  hasActiveInjuries: boolean;
}): ReadinessBreakdown {
  const { runs, targetRaceKm, hasActiveInjuries } = opts;

  // CONSISTENCY: % of last 14 days with at least one run, capped
  const days = new Set(runs.map((r) => r.run_date));
  const last14 = new Date();
  let runDaysIn14 = 0;
  for (let i = 0; i < 14; i++) {
    const d = new Date(last14);
    d.setDate(d.getDate() - i);
    if (days.has(d.toISOString().slice(0, 10))) runDaysIn14++;
  }
  // Target ~4 runs/week = 8 in 14 days
  const consistency = Math.round(Math.min(100, (runDaysIn14 / 8) * 100));

  // ENDURANCE: longest recent run as % of target race
  const recentRuns = runs.slice(0, 30);
  const longest = recentRuns.length ? Math.max(...recentRuns.map((r) => r.distance_km)) : 0;
  // Half marathon plan: need 75% of race distance in training
  const enduranceTarget = targetRaceKm * 0.75;
  const endurance = Math.round(Math.min(100, (longest / enduranceTarget) * 100));

  // RECOVERY: average recovery_status from last 10 runs
  const recoveries = runs.slice(0, 10).map((r) => r.recovery_status).filter((v): v is number => typeof v === "number");
  const recovery = recoveries.length
    ? Math.round((recoveries.reduce((a, b) => a + b, 0) / recoveries.length) * 10)
    : 70;

  // INJURY RISK breakdown
  const risk = computeInjuryRisk({ runs, hasActiveInjuries });
  const injuryRisk = 100 - risk.score; // invert so higher = safer

  // OVERALL = weighted combination
  let overall = consistency * 0.25 + endurance * 0.35 + recovery * 0.2 + injuryRisk * 0.2;
  if (hasActiveInjuries) overall *= 0.75;

  return {
    overall: Math.round(overall),
    consistency,
    endurance,
    recovery,
    injuryRisk,
  };
}

// ============================================================================
// INJURY RISK ENGINE
// ============================================================================
export interface InjuryRisk {
  score: number;           // 0-100, higher = more risk
  level: "low" | "moderate" | "high";
  factors: { label: string; severity: "ok" | "watch" | "alert"; detail: string }[];
  recommendations: string[];
}

export function computeInjuryRisk(opts: {
  runs: CompletedRun[];
  hasActiveInjuries: boolean;
}): InjuryRisk {
  const { runs, hasActiveInjuries } = opts;
  const factors: InjuryRisk["factors"] = [];
  const recs: string[] = [];
  let score = 0;

  // Active injuries = automatic high risk
  if (hasActiveInjuries) {
    score += 50;
    factors.push({ label: "Active injury reported", severity: "alert", detail: "You've flagged an active injury." });
    recs.push("Follow injury-specific recovery from the Profile screen.");
  }

  // Recent pain reports
  const recentPain = runs.slice(0, 7).filter((r) => r.pain_reported).length;
  if (recentPain >= 2) {
    score += 25;
    factors.push({ label: "Repeated pain", severity: "alert", detail: `${recentPain} runs with pain in last week.` });
    recs.push("Take 2-3 days of full rest. If pain persists, see a physio.");
  } else if (recentPain === 1) {
    score += 10;
    factors.push({ label: "Pain logged once", severity: "watch", detail: "Monitor closely." });
  } else {
    factors.push({ label: "No pain reported", severity: "ok", detail: "Body responding well." });
  }

  // Low recovery trend
  const recs7 = runs.slice(0, 7).map((r) => r.recovery_status).filter((v): v is number => typeof v === "number");
  if (recs7.length) {
    const avg = recs7.reduce((a, b) => a + b, 0) / recs7.length;
    if (avg < 5) {
      score += 20;
      factors.push({ label: "Low recovery", severity: "alert", detail: `Avg ${avg.toFixed(1)}/10 last week.` });
      recs.push("Prioritize sleep, hydration, and easy days.");
    } else if (avg < 7) {
      score += 10;
      factors.push({ label: "Moderate recovery", severity: "watch", detail: `Avg ${avg.toFixed(1)}/10 last week.` });
    } else {
      factors.push({ label: "Good recovery", severity: "ok", detail: `Avg ${avg.toFixed(1)}/10 last week.` });
    }
  }

  // Rapid mileage increase (10% rule)
  const thisWeek = mileageInLastDays(runs, 7);
  const lastWeek = mileageInLastDays(runs, 14) - thisWeek;
  if (lastWeek > 0 && thisWeek > lastWeek * 1.15) {
    score += 15;
    factors.push({
      label: "Mileage spike",
      severity: "alert",
      detail: `+${Math.round(((thisWeek - lastWeek) / lastWeek) * 100)}% vs last week (>10% rule).`,
    });
    recs.push("Hold mileage steady next week to let the body adapt.");
  } else if (lastWeek > 0) {
    factors.push({
      label: "Mileage progression",
      severity: "ok",
      detail: `Within safe range vs last week.`,
    });
  }

  // High fatigue (low energy)
  const energy = runs.slice(0, 5).map((r) => r.energy_level).filter((v): v is number => typeof v === "number");
  if (energy.length && energy.reduce((a, b) => a + b, 0) / energy.length < 5) {
    score += 10;
    factors.push({ label: "Fatigue building", severity: "watch", detail: "Energy levels trending low." });
    recs.push("Consider an easy week or extra rest day.");
  }

  score = Math.max(0, Math.min(100, score));
  const level = score >= 50 ? "high" : score >= 25 ? "moderate" : "low";

  if (level === "low" && recs.length === 0) {
    recs.push("Keep doing what you're doing — your body is handling the load well.");
  }

  return { score, level, factors, recommendations: recs };
}

function mileageInLastDays(runs: CompletedRun[], days: number): number {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutISO = cutoff.toISOString().slice(0, 10);
  return runs.filter((r) => r.run_date >= cutISO).reduce((s, r) => s + r.distance_km, 0);
}

// ============================================================================
// RACE PREDICTIONS (enhanced with mileage + long run factors)
// ============================================================================
export interface RacePredictions {
  "5k_seconds": number;
  "10k_seconds": number;
  half_seconds: number;
  full_seconds: number;
  confidence: "low" | "medium" | "high";
}

export function predictRaces(runs: CompletedRun[]): RacePredictions | null {
  const valid = runs.filter((r) => r.distance_km >= 3 && r.duration_seconds > 0);
  if (!valid.length) return null;

  // Use the best pace recent run as anchor (Riegel formula)
  const best = valid.reduce((a, c) =>
    c.duration_seconds / c.distance_km < a.duration_seconds / a.distance_km ? c : a
  );

  const predict = (km: number): number => Math.round(best.duration_seconds * Math.pow(km / best.distance_km, 1.06));

  // Adjust marathon prediction based on long-run training (penalize if untrained)
  const longest = Math.max(...runs.map((r) => r.distance_km));
  const weeklyKm = mileageInLastDays(runs, 7);
  let marathonAdjust = 1.0;
  let halfAdjust = 1.0;
  if (longest < 30 && weeklyKm < 40) marathonAdjust = 1.1; // 10% slower if undertrained
  if (longest < 16 && weeklyKm < 25) halfAdjust = 1.06;

  const confidence: "low" | "medium" | "high" =
    valid.length >= 10 && weeklyKm >= 20 ? "high" : valid.length >= 3 ? "medium" : "low";

  return {
    "5k_seconds": predict(5),
    "10k_seconds": predict(10),
    half_seconds: Math.round(predict(21.1) * halfAdjust),
    full_seconds: Math.round(predict(42.195) * marathonAdjust),
    confidence,
  };
}

// ============================================================================
// SMART RUN VALIDATION
// ============================================================================
export interface ValidationWarning {
  level: "info" | "warn";
  message: string;
}

export function validateNewRun(
  newRun: { distance_km: number; duration_seconds: number },
  history: CompletedRun[]
): ValidationWarning | null {
  if (!history.length) return null;

  const newPace = newRun.duration_seconds / newRun.distance_km / 60; // min/km
  const recentPaces = history.slice(0, 20)
    .filter((r) => r.distance_km >= 1)
    .map((r) => r.duration_seconds / r.distance_km / 60);
  if (!recentPaces.length) return null;

  const avgPace = recentPaces.reduce((a, b) => a + b, 0) / recentPaces.length;
  const minHistorical = Math.min(...recentPaces);

  // 25%+ faster than best ever = suspicious
  if (newPace < minHistorical * 0.75) {
    return {
      level: "warn",
      message: `That pace is significantly faster than your usual ${avgPace.toFixed(1)} min/km. Double-check distance and time?`,
    };
  }

  // Massive distance jump
  const maxRecent = Math.max(...history.slice(0, 20).map((r) => r.distance_km));
  if (newRun.distance_km > maxRecent * 1.8 && maxRecent > 3) {
    return {
      level: "warn",
      message: `${newRun.distance_km.toFixed(1)}km is a big jump from your recent longest ${maxRecent.toFixed(1)}km. Are you sure?`,
    };
  }

  return null;
}

// ============================================================================
// WEEKLY REPORT
// ============================================================================
export interface WeeklyReport {
  weekStart: string;
  totalDistanceKm: number;
  totalRuns: number;
  longestRunKm: number;
  avgPaceMinPerKm: number;
  avgRecovery: number | null;
  prevWeekKm: number;
  trend: "up" | "down" | "flat";
  warnings: string[];
}

export function buildWeeklyReport(runs: CompletedRun[]): WeeklyReport | null {
  if (!runs.length) return null;
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7;
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - dayOfWeek);
  const wsISO = weekStart.toISOString().slice(0, 10);
  const prevWeekStart = new Date(weekStart);
  prevWeekStart.setDate(prevWeekStart.getDate() - 7);
  const pwsISO = prevWeekStart.toISOString().slice(0, 10);

  const thisWeek = runs.filter((r) => r.run_date >= wsISO);
  const prevWeek = runs.filter((r) => r.run_date >= pwsISO && r.run_date < wsISO);

  if (!thisWeek.length) return null;

  const totalDistanceKm = thisWeek.reduce((s, r) => s + r.distance_km, 0);
  const prevWeekKm = prevWeek.reduce((s, r) => s + r.distance_km, 0);
  const longestRunKm = Math.max(...thisWeek.map((r) => r.distance_km));
  const avgPace = avgPaceMinPerKm(thisWeek);
  const recs = thisWeek.map((r) => r.recovery_status).filter((v): v is number => typeof v === "number");
  const avgRecovery = recs.length ? recs.reduce((a, b) => a + b, 0) / recs.length : null;

  const trend: "up" | "down" | "flat" =
    prevWeekKm === 0 ? "up" :
    totalDistanceKm > prevWeekKm * 1.03 ? "up" :
    totalDistanceKm < prevWeekKm * 0.97 ? "down" : "flat";

  const warnings: string[] = [];
  if (prevWeekKm > 0 && totalDistanceKm > prevWeekKm * 1.15) {
    warnings.push(`Mileage jumped ${Math.round(((totalDistanceKm - prevWeekKm) / prevWeekKm) * 100)}% — watch for injury.`);
  }
  if (avgRecovery !== null && avgRecovery < 5) {
    warnings.push("Recovery scores are low — add a rest day.");
  }
  if (thisWeek.some((r) => r.pain_reported)) {
    warnings.push("Pain reported this week — see the Injury Hub.");
  }

  return {
    weekStart: wsISO,
    totalDistanceKm,
    totalRuns: thisWeek.length,
    longestRunKm,
    avgPaceMinPerKm: avgPace,
    avgRecovery,
    prevWeekKm,
    trend,
    warnings,
  };
}

// Helper for weekly mileage on dashboard
export function weeklyMileageKm(runs: CompletedRun[]): number {
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7;
  const ws = new Date(now);
  ws.setDate(now.getDate() - dayOfWeek);
  const wsISO = ws.toISOString().slice(0, 10);
  return runs.filter((r) => r.run_date >= wsISO).reduce((s, r) => s + r.distance_km, 0);
}

// Derive an UP-TO-DATE profile from logged runs (overrides stale stored values).
// This is what makes the "adaptive" promise real.
export function deriveLiveProfile<T extends {
  longest_run_km?: number;
  weekly_mileage_km?: number;
  avg_pace_min_per_km?: number;
  fastest_5k_seconds?: number;
}>(stored: T, runs: CompletedRun[]): T {
  if (!runs.length) return stored;
  const stats = lifetimeStats(runs);
  const weekly = weeklyMileageKm(runs);
  // Best 5K time: nearest distance 4.5-5.5km, fastest
  const near5k = runs.filter((r) => r.distance_km >= 4.5 && r.distance_km <= 5.5);
  const best5k = near5k.length ? Math.min(...near5k.map((r) => r.duration_seconds)) : undefined;
  return {
    ...stored,
    longest_run_km: Math.max(stored.longest_run_km ?? 0, stats.longestRunKm),
    weekly_mileage_km: Math.max(stored.weekly_mileage_km ?? 0, weekly),
    avg_pace_min_per_km: stats.avgPaceMinPerKm > 0 ? stats.avgPaceMinPerKm : stored.avg_pace_min_per_km,
    fastest_5k_seconds: best5k ?? stored.fastest_5k_seconds,
  };
}

// Keep old simple readiness for backward compat
export function computeReadiness(opts: {
  weeklyMileage: number;
  targetMileage: number;
  longestRecentKm: number;
  targetRaceKm: number;
  avgRecovery?: number;
  hasInjury?: boolean;
}): number {
  const mileageRatio = Math.min(opts.weeklyMileage / Math.max(opts.targetMileage, 1), 1);
  const longRatio = Math.min(opts.longestRecentKm / opts.targetRaceKm, 1);
  const recovery = (opts.avgRecovery ?? 7) / 10;
  let score = (mileageRatio * 0.4 + longRatio * 0.4 + recovery * 0.2) * 100;
  if (opts.hasInjury) score *= 0.7;
  return Math.round(Math.max(0, Math.min(100, score)));
}
