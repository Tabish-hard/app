// Utility helpers for Stride42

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

export function daysBetween(a: string, b: string): number {
  const da = new Date(a).getTime();
  const db = new Date(b).getTime();
  return Math.round((db - da) / (1000 * 60 * 60 * 24));
}

export function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Achievement detection — returns badges newly earned given a list of runs.
const BADGES = [
  { code: "first_run", title: "First Run", desc: "You started!", minKm: 0.1 },
  { code: "first_5k", title: "First 5K", desc: "5km completed", minKm: 5 },
  { code: "first_10k", title: "First 10K", desc: "10km completed", minKm: 10 },
  { code: "first_15k", title: "First 15K", desc: "15km completed", minKm: 15 },
  { code: "first_half", title: "First Half Marathon", desc: "21.1km completed", minKm: 21.0 },
  { code: "first_25k", title: "First 25K", desc: "25km completed", minKm: 25 },
  { code: "first_30k", title: "First 30K", desc: "30km completed", minKm: 30 },
  { code: "first_full", title: "First Marathon", desc: "42.195km completed", minKm: 42.0 },
];

export function computeEarnedBadges(runs: { distance_km: number }[]): string[] {
  if (!runs.length) return [];
  const maxKm = Math.max(...runs.map((r) => r.distance_km));
  const earned: string[] = [];
  for (const b of BADGES) {
    if (maxKm >= b.minKm) earned.push(b.code);
  }
  return earned;
}

export function getBadgeMeta(code: string) {
  return BADGES.find((b) => b.code === code);
}

export function allBadges() {
  return BADGES;
}

// Race readiness: weighted score from weekly mileage progress, recent long run, recovery.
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

export function streakFromRuns(runs: { run_date: string }[]): number {
  if (!runs.length) return 0;
  const days = new Set(runs.map((r) => r.run_date));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.has(key)) {
      streak++;
    } else if (streak > 0 && i > 1) {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
