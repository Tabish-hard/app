// Storage keys for local persistence (used in demo mode when Supabase isn't configured).

export const StorageKeys = {
  AUTH_USER: "stride42.auth.user",
  PROFILE: "stride42.profile",
  PLAN: "stride42.plan",
  RUNS: "stride42.runs",
  ACHIEVEMENTS: "stride42.achievements",
  COACH_MESSAGES: "stride42.coach.messages",
  STREAK_DATA: "stride42.streak",
  INJURIES: "stride42.injuries",
  COACH_BRIEF_CACHE: "stride42.coach.brief.cache",
} as const;
