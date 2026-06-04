// Domain types for Stride42

export type Gender = "male" | "female" | "other" | "prefer_not";
export type GoalRace = "half" | "full";
export type FitnessLevel = "beginner" | "intermediate" | "advanced";
export type WorkoutType =
  | "easy"
  | "long"
  | "tempo"
  | "interval"
  | "recovery"
  | "rest";

export interface UserProfile {
  id?: string;
  email?: string;
  name?: string;
  age?: number;
  gender?: Gender;
  height_cm?: number;
  weight_kg?: number;
  // Experience
  longest_run_km?: number;
  weekly_mileage_km?: number;
  avg_pace_min_per_km?: number;
  fastest_5k_seconds?: number;
  fastest_10k_seconds?: number;
  previous_half?: boolean;
  previous_full?: boolean;
  // Availability
  days_per_week?: number;
  preferred_days?: string[];
  long_run_day?: string;
  // Goals
  goal_race?: GoalRace;
  target_race_date?: string;
  goal_time_seconds?: number;
  // Health
  injury_history?: string;
  current_injuries?: string;
  fitness_level?: FitnessLevel;
  // Meta
  is_premium?: boolean;
  onboarded?: boolean;
  current_streak?: number;
  longest_streak?: number;
  race_readiness_score?: number;
}

export interface PlannedWorkout {
  day: string;
  type: WorkoutType;
  distance_km: number | null;
  duration_min: number | null;
  pace_target: string | null;
  description: string;
}

export interface PlanWeek {
  week_number: number;
  focus: string;
  total_distance_km: number;
  workouts: PlannedWorkout[];
}

export interface TrainingPlan {
  total_weeks: number;
  goal_race: GoalRace;
  philosophy: string;
  weeks: PlanWeek[];
  current_week?: number;
  start_date?: string;
}

export interface CompletedRun {
  id?: string;
  run_date: string;
  distance_km: number;
  duration_seconds: number;
  pace_min_per_km?: number;
  effort?: number;
  difficulty?: number;
  pain_reported?: boolean;
  pain_location?: string;
  energy_level?: number;
  recovery_status?: number;
  notes?: string;
  created_at?: string;
}

export interface Achievement {
  badge_code: string;
  title: string;
  description: string;
  earned_at?: string;
}

export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}
