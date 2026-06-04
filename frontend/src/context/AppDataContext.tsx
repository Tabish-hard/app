// AppData context — manages training plan, runs, achievements, coach history.
// Persists to AsyncStorage (and would mirror to Supabase if configured).

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { storage } from "@/src/utils/storage";
import { StorageKeys } from "@/src/lib/storage-keys";
import type { TrainingPlan, CompletedRun, CoachMessage } from "@/src/lib/types";
import { computeEarnedBadges, getBadgeMeta, streakFromRuns } from "@/src/lib/utils";
import { useAuth } from "./AuthContext";

interface AppDataCtx {
  plan: TrainingPlan | null;
  runs: CompletedRun[];
  achievements: string[];
  streak: number;
  coachMessages: CoachMessage[];
  injuries: string[];
  loading: boolean;
  setPlan: (p: TrainingPlan | null) => Promise<void>;
  addRun: (r: CompletedRun) => Promise<{ newBadges: string[] }>;
  deleteRun: (id: string) => Promise<void>;
  addCoachMessage: (m: CoachMessage) => Promise<void>;
  clearCoachMessages: () => Promise<void>;
  reportInjury: (type: string) => Promise<void>;
  clearInjury: (type: string) => Promise<void>;
  advanceWeek: () => Promise<void>;
}

const Ctx = createContext<AppDataCtx | null>(null);

export function useAppData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAppData must be used inside AppDataProvider");
  return c;
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [plan, setPlanState] = useState<TrainingPlan | null>(null);
  const [runs, setRuns] = useState<CompletedRun[]>([]);
  const [achievements, setAchievements] = useState<string[]>([]);
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [injuries, setInjuries] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [p, r, a, m, i] = await Promise.all([
        storage.getItem<any>(StorageKeys.PLAN, null),
        storage.getItem<any>(StorageKeys.RUNS, []),
        storage.getItem<any>(StorageKeys.ACHIEVEMENTS, []),
        storage.getItem<any>(StorageKeys.COACH_MESSAGES, []),
        storage.getItem<any>(StorageKeys.INJURIES, []),
      ]);
      if (p && typeof p === "object") setPlanState(p);
      if (Array.isArray(r)) setRuns(r);
      if (Array.isArray(a)) setAchievements(a);
      if (Array.isArray(m)) setCoachMessages(m);
      if (Array.isArray(i)) setInjuries(i);
      setLoading(false);
    })();
  }, [user?.id]);

  const setPlan = useCallback(async (p: TrainingPlan | null) => {
    setPlanState(p);
    if (p) await storage.setItem(StorageKeys.PLAN, p as any);
    else await storage.removeItem(StorageKeys.PLAN);
  }, []);

  const addRun = useCallback(async (r: CompletedRun) => {
    const withId = { ...r, id: r.id ?? `run_${Date.now()}`, created_at: new Date().toISOString() };
    const updated = [withId, ...runs];
    setRuns(updated);
    await storage.setItem(StorageKeys.RUNS, updated as any);
    // Invalidate today's coach brief so it regenerates with new run
    await storage.removeItem(StorageKeys.COACH_BRIEF_CACHE);
    // Detect new badges (distance + streak + lifetime + pace)
    const earned = computeEarnedBadges(updated);
    const newBadges = earned.filter((b) => !achievements.includes(b));
    if (newBadges.length) {
      const updatedAch = [...achievements, ...newBadges];
      setAchievements(updatedAch);
      await storage.setItem(StorageKeys.ACHIEVEMENTS, updatedAch as any);
    }
    return { newBadges };
  }, [runs, achievements]);

  const deleteRun = useCallback(async (id: string) => {
    const updated = runs.filter((r) => r.id !== id);
    setRuns(updated);
    await storage.setItem(StorageKeys.RUNS, updated as any);
  }, [runs]);

  const addCoachMessage = useCallback(async (m: CoachMessage) => {
    const updated = [...coachMessages, m];
    setCoachMessages(updated);
    await storage.setItem(StorageKeys.COACH_MESSAGES, updated as any);
  }, [coachMessages]);

  const clearCoachMessages = useCallback(async () => {
    setCoachMessages([]);
    await storage.removeItem(StorageKeys.COACH_MESSAGES);
  }, []);

  const reportInjury = useCallback(async (type: string) => {
    if (injuries.includes(type)) return;
    const updated = [...injuries, type];
    setInjuries(updated);
    await storage.setItem(StorageKeys.INJURIES, updated as any);
  }, [injuries]);

  const clearInjury = useCallback(async (type: string) => {
    const updated = injuries.filter((i) => i !== type);
    setInjuries(updated);
    await storage.setItem(StorageKeys.INJURIES, updated as any);
  }, [injuries]);

  const advanceWeek = useCallback(async () => {
    if (!plan) return;
    const next = Math.min((plan.current_week ?? 1) + 1, plan.total_weeks);
    const updated = { ...plan, current_week: next };
    await setPlan(updated);
  }, [plan, setPlan]);

  const streak = streakFromRuns(runs);

  return (
    <Ctx.Provider
      value={{
        plan,
        runs,
        achievements,
        streak,
        coachMessages,
        injuries,
        loading,
        setPlan,
        addRun,
        deleteRun,
        addCoachMessage,
        clearCoachMessages,
        reportInjury,
        clearInjury,
        advanceWeek,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export { getBadgeMeta };
