"""
Stride42 Backend
Adaptive AI Running Coach
"""
import os
import json
import logging
from pathlib import Path
from datetime import datetime, timezone
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pydantic import BaseModel, Field

from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY", "")
SUPABASE_CONFIGURED = bool(SUPABASE_URL) and "YOUR-PROJECT-REF" not in SUPABASE_URL

# Lazy Supabase client (only initialized when credentials are real)
_supabase_client = None
def get_supabase():
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client
    if not SUPABASE_CONFIGURED:
        return None
    try:
        from supabase import create_client
        _supabase_client = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)
        return _supabase_client
    except Exception as e:
        logging.error(f"Supabase init failed: {e}")
        return None


app = FastAPI(title="Stride42 API")
api = APIRouter(prefix="/api")


# ============================================================================
# MODELS
# ============================================================================
class UserProfile(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    longest_run_km: Optional[float] = 0
    weekly_mileage_km: Optional[float] = 0
    avg_pace_min_per_km: Optional[float] = None
    fastest_5k_seconds: Optional[int] = None
    fastest_10k_seconds: Optional[int] = None
    previous_half: Optional[bool] = False
    previous_full: Optional[bool] = False
    days_per_week: Optional[int] = 3
    preferred_days: Optional[List[str]] = []
    long_run_day: Optional[str] = "sunday"
    goal_race: Optional[Literal["half", "full"]] = "half"
    target_race_date: Optional[str] = None
    goal_time_seconds: Optional[int] = None
    injury_history: Optional[str] = None
    current_injuries: Optional[str] = None
    fitness_level: Optional[str] = "beginner"


class GeneratePlanRequest(BaseModel):
    profile: UserProfile


class CompletedRun(BaseModel):
    run_date: str
    distance_km: float
    duration_seconds: int
    pace_min_per_km: Optional[float] = None
    effort: Optional[int] = None
    difficulty: Optional[int] = None
    pain_reported: Optional[bool] = False
    pain_location: Optional[str] = None
    energy_level: Optional[int] = None
    recovery_status: Optional[int] = None
    notes: Optional[str] = None


class AdaptPlanRequest(BaseModel):
    profile: UserProfile
    current_plan: dict
    recent_runs: List[CompletedRun] = []
    missed_workouts: int = 0
    active_injuries: List[str] = []
    week_number: int = 1


class CoachChatRequest(BaseModel):
    session_id: str
    message: str
    profile: Optional[UserProfile] = None
    recent_runs: Optional[List[CompletedRun]] = []
    current_plan_summary: Optional[str] = None


class RacePredictionRequest(BaseModel):
    recent_runs: List[CompletedRun]


# ============================================================================
# LLM HELPERS (modular — swap provider in one place)
# ============================================================================
DEFAULT_PROVIDER = "openai"
DEFAULT_MODEL = "gpt-4o"

def make_chat(session_id: str, system_message: str) -> LlmChat:
    """Create an LLM chat session. Switch provider/model here to migrate later."""
    return LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model(DEFAULT_PROVIDER, DEFAULT_MODEL)


# ============================================================================
# PLAN GENERATOR
# ============================================================================
PLAN_SYSTEM_PROMPT = """You are an elite running coach with 20+ years of experience training runners from beginner to marathon finisher.

Generate a structured, week-by-week training plan as VALID JSON. The plan must be safe, progressive, and personalized to the runner's data.

Rules:
1. Follow the 10% rule (don't increase weekly mileage by more than 10% per week).
2. Include 1 long run, 1-2 easy runs, optionally 1 tempo OR interval session, and rest days.
3. Taper for the last 2-3 weeks before race day.
4. If runner is a beginner, use more run-walk intervals and conservative mileage.
5. Half marathon plans: 10-14 weeks. Full marathon plans: 14-20 weeks.

Return ONLY valid JSON in this exact format (no markdown, no commentary):
{
  "total_weeks": <int>,
  "goal_race": "<half|full>",
  "philosophy": "<2 sentence summary of the plan approach>",
  "weeks": [
    {
      "week_number": 1,
      "focus": "<short focus, e.g. 'Base building'>",
      "total_distance_km": <float>,
      "workouts": [
        {
          "day": "monday",
          "type": "easy|long|tempo|interval|recovery|rest",
          "distance_km": <float or null>,
          "duration_min": <int or null>,
          "pace_target": "<string or null>",
          "description": "<short workout description>"
        }
      ]
    }
  ]
}
"""


@api.post("/plan/generate")
async def generate_training_plan(req: GeneratePlanRequest):
    """Generate a personalized adaptive training plan via AI."""
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM not configured")

    p = req.profile
    user_prompt = f"""Generate a training plan for this runner:

- Goal race: {p.goal_race} marathon ({"21.1km" if p.goal_race == "half" else "42.195km"})
- Target race date: {p.target_race_date or "12 weeks from now"}
- Fitness level: {p.fitness_level}
- Age: {p.age}, Gender: {p.gender}
- Longest run ever: {p.longest_run_km} km
- Current weekly mileage: {p.weekly_mileage_km} km
- Average pace: {p.avg_pace_min_per_km} min/km
- Fastest 5K: {p.fastest_5k_seconds} seconds
- Days available per week: {p.days_per_week}
- Preferred running days: {", ".join(p.preferred_days or [])}
- Long run day: {p.long_run_day}
- Previous half marathon: {p.previous_half}
- Previous full marathon: {p.previous_full}
- Injury history: {p.injury_history or "none"}
- Current injuries: {p.current_injuries or "none"}
- Goal finish time (seconds): {p.goal_time_seconds}

Return the JSON plan now."""

    try:
        chat = make_chat(f"plan-{datetime.now().timestamp()}", PLAN_SYSTEM_PROMPT)
        response = await chat.send_message(UserMessage(text=user_prompt))
        # Try to parse JSON (LLM may wrap in markdown)
        text = response.strip()
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
            text = text.strip()
        plan = json.loads(text)
        return {"plan": plan}
    except json.JSONDecodeError as e:
        raise HTTPException(500, f"AI returned invalid JSON: {e}")
    except Exception as e:
        logging.error(f"Plan gen error: {e}")
        raise HTTPException(500, f"Plan generation failed: {e}")


# ============================================================================
# ADAPTIVE COACHING — adjusts plan based on user behavior
# ============================================================================
ADAPT_SYSTEM_PROMPT = """You are Coach Stride, an adaptive AI running coach. You analyze a runner's recent activity and adjust their training plan accordingly.

Decision Rules:
- If runner missed 2+ workouts this week: reduce next week's mileage by 15-20%, add an extra rest day.
- If runner reports pain (any): replace next 2 hard sessions with easy/rest, recommend recovery.
- If recovery_status or energy_level averages <= 4: reduce intensity 10-15%, add recovery focus.
- If recovery_status >= 8 AND pace improved >5%: can slightly increase intensity OR add quality session.
- If active injuries present: cut next 7 days mileage by 30%+, NO tempo/interval, focus mobility.
- Always explain WHY in 2-3 sentences.

Return ONLY valid JSON (no markdown):
{
  "needs_adjustment": <bool>,
  "trigger": "<missed_workout|fatigue|injury|pace_improvement|on_track>",
  "reasoning": "<2-3 sentence coach explanation>",
  "adjustments": {
    "next_week_mileage_pct_change": <float, e.g. -0.15 for -15%>,
    "skip_quality_sessions": <bool>,
    "extra_rest_days": <int>,
    "focus": "<short focus, e.g. 'Active recovery week'>"
  },
  "motivational_message": "<1-2 sentence message for the runner>"
}
"""


@api.post("/plan/adapt")
async def adapt_plan(req: AdaptPlanRequest):
    """AI analyzes recent data and returns adjustments."""
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM not configured")

    runs_summary = "\n".join([
        f"  - {r.run_date}: {r.distance_km}km in {r.duration_seconds//60}min, "
        f"effort {r.effort}/10, difficulty {r.difficulty}/10, "
        f"energy {r.energy_level}/10, recovery {r.recovery_status}/10, "
        f"pain: {r.pain_location or 'none'}"
        for r in req.recent_runs[-10:]
    ]) or "  - No recent runs"

    user_prompt = f"""Analyze this runner's recent week and decide if the plan needs adjustment.

Current week: {req.week_number}
Goal: {req.profile.goal_race} marathon
Missed workouts: {req.missed_workouts}
Active injuries: {", ".join(req.active_injuries) or "none"}

Recent runs (last 10):
{runs_summary}

Return your JSON decision now."""

    try:
        chat = make_chat(f"adapt-{datetime.now().timestamp()}", ADAPT_SYSTEM_PROMPT)
        response = await chat.send_message(UserMessage(text=user_prompt))
        text = response.strip()
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
            text = text.strip()
        return json.loads(text)
    except Exception as e:
        logging.error(f"Adapt error: {e}")
        raise HTTPException(500, f"Adaptation failed: {e}")


# ============================================================================
# COACH STRIDE CHAT
# ============================================================================
COACH_SYSTEM_PROMPT = """You are Coach Stride, a warm, knowledgeable, and deeply personalized AI running coach for the Stride42 app.

CRITICAL RULES:
1. ALWAYS reference the runner's specific data when giving advice (age, weekly mileage, longest run, recent recovery scores, injuries, etc.).
2. Make every response feel tailored to THIS runner, not generic. Example:
   BAD: "Run slower on long runs."
   GOOD: "Because you're 40, running only 3km/week, and have a history of shin splints, I'd keep long runs at conversational pace and grow mileage just 5-10% per week."
3. Concise: 3-5 sentences unless complexity demands more.
4. Practical advice on pacing, recovery, nutrition, injury prevention, race-day strategy.
5. Never recommend ignoring pain. Always prioritize safety.
6. Celebrate wins. Coach through setbacks.

You are NOT a doctor — for medical issues, recommend seeing a physiotherapist or sports medicine professional."""


def _build_coach_context(req: "CoachChatRequest") -> str:
    """Build rich context block for Coach Stride."""
    blocks = []
    if req.profile:
        p = req.profile
        blocks.append(
            "RUNNER PROFILE:\n"
            f"- Name: {p.name or 'runner'}, Age: {p.age or 'unknown'}, Gender: {p.gender or 'unknown'}\n"
            f"- Fitness level: {p.fitness_level}\n"
            f"- Goal race: {p.goal_race} marathon, target date: {p.target_race_date or 'TBD'}\n"
            f"- Goal time: {p.goal_time_seconds} sec\n"
            f"- Longest run ever: {p.longest_run_km}km\n"
            f"- Current weekly mileage: {p.weekly_mileage_km}km\n"
            f"- Average pace: {p.avg_pace_min_per_km} min/km\n"
            f"- Fastest 5K: {p.fastest_5k_seconds} sec\n"
            f"- Previous half: {p.previous_half}, Previous full: {p.previous_full}\n"
            f"- Injury history: {p.injury_history or 'none'}\n"
            f"- Current injuries: {p.current_injuries or 'none'}\n"
        )
    if req.recent_runs:
        rec = []
        for r in req.recent_runs[-7:]:
            pace = (r.duration_seconds / max(r.distance_km, 0.01) / 60) if r.distance_km else 0
            rec.append(
                f"  - {r.run_date}: {r.distance_km}km in {r.duration_seconds//60}min "
                f"(pace {pace:.2f} min/km), effort {r.effort or '?'}/10, "
                f"recovery {r.recovery_status or '?'}/10, energy {r.energy_level or '?'}/10, "
                f"pain: {r.pain_location or 'none'}"
            )
        blocks.append("RECENT RUNS:\n" + "\n".join(rec))
    if req.current_plan_summary:
        blocks.append(f"CURRENT PLAN: {req.current_plan_summary}")
    return "\n\n".join(blocks) if blocks else ""


@api.post("/coach/chat")
async def coach_chat(req: CoachChatRequest):
    """Stream Coach Stride's response."""
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM not configured")

    context = _build_coach_context(req)
    system = COACH_SYSTEM_PROMPT + ("\n\n" + context if context else "")
    chat = make_chat(req.session_id, system)

    async def event_generator():
        try:
            async for event in chat.stream_message(UserMessage(text=req.message)):
                if isinstance(event, TextDelta):
                    yield f"data: {json.dumps({'delta': event.content})}\n\n"
                elif isinstance(event, StreamDone):
                    yield f"data: {json.dumps({'done': True})}\n\n"
                    break
        except Exception as e:
            logging.error(f"Coach stream error: {e}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# Non-streaming fallback for clients that struggle with SSE
@api.post("/coach/chat-sync")
async def coach_chat_sync(req: CoachChatRequest):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM not configured")

    context = _build_coach_context(req)
    system = COACH_SYSTEM_PROMPT + ("\n\n" + context if context else "")

    try:
        chat = make_chat(req.session_id, system)
        response = await chat.send_message(UserMessage(text=req.message))
        return {"reply": response}
    except Exception as e:
        logging.error(f"Coach sync error: {e}")
        raise HTTPException(500, f"Coach error: {e}")


# ============================================================================
# TODAY'S COACH BRIEF
# ============================================================================
class CoachBriefRequest(BaseModel):
    profile: UserProfile
    todays_workout: Optional[dict] = None
    recovery_status: Optional[int] = None
    injury_risk_level: Optional[str] = "low"
    recent_runs: List[CompletedRun] = []
    current_week: Optional[int] = None
    total_weeks: Optional[int] = None
    streak_days: Optional[int] = 0


BRIEF_SYSTEM_PROMPT = """You are Coach Stride. Generate a SHORT daily coach brief (5-7 lines max) for the runner. Use this exact format:

Good morning {name}.

Today's workout: {workout description in 1 short line}
Focus: {1 line of mental/technique focus}
Estimated duration: {time range}
Recovery status: {one word + brief}
Injury risk: {Low/Moderate/High + brief}

End with one short motivational line referencing their data (streak, week number, or recent improvement). Be warm but concise. Reference their actual data."""


@api.post("/coach/brief")
async def coach_brief(req: CoachBriefRequest):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM not configured")

    p = req.profile
    wo = req.todays_workout or {"type": "rest", "description": "Rest day"}
    recent_summary = ", ".join([
        f"{r.distance_km}km" for r in req.recent_runs[-3:]
    ]) or "no recent runs yet"

    user_prompt = f"""Generate today's coach brief.

Runner: {p.name or 'runner'}, age {p.age or 'unknown'}, level {p.fitness_level}
Goal: {p.goal_race} marathon
Plan progress: Week {req.current_week or 1} of {req.total_weeks or 12}
Today's workout: type={wo.get('type')}, {wo.get('distance_km') or ''}km, "{wo.get('description', '')}"
Recovery status: {req.recovery_status or 'unknown'}/10
Injury risk: {req.injury_risk_level}
Current streak: {req.streak_days} days
Recent runs: {recent_summary}

Generate the brief now."""

    try:
        chat = make_chat(f"brief-{datetime.now().timestamp()}", BRIEF_SYSTEM_PROMPT)
        response = await chat.send_message(UserMessage(text=user_prompt))
        return {"brief": response.strip()}
    except Exception as e:
        logging.error(f"Brief error: {e}")
        raise HTTPException(500, f"Brief generation failed: {e}")


# ============================================================================
# RACE PREDICTOR — Riegel formula
# ============================================================================
@api.post("/predict/race-times")
async def predict_race_times(req: RacePredictionRequest):
    """
    Use Riegel's formula: T2 = T1 * (D2/D1)^1.06
    Pick the best recent performance (highest VDOT proxy).
    """
    if not req.recent_runs:
        raise HTTPException(400, "Need at least one recent run")

    # Filter to runs >= 3km for reliability
    runs = [r for r in req.recent_runs if r.distance_km >= 3 and r.duration_seconds > 0]
    if not runs:
        return {
            "predictions": None,
            "message": "Need at least one run of 3km+ to predict.",
        }

    # Pick the run with best pace as reference
    best = min(runs, key=lambda r: r.duration_seconds / r.distance_km)

    def predict(target_km: float) -> int:
        return int(best.duration_seconds * (target_km / best.distance_km) ** 1.06)

    return {
        "predictions": {
            "5k_seconds": predict(5),
            "10k_seconds": predict(10),
            "half_seconds": predict(21.1),
            "full_seconds": predict(42.195),
        },
        "based_on": {
            "distance_km": best.distance_km,
            "duration_seconds": best.duration_seconds,
            "date": best.run_date,
        },
    }


# ============================================================================
# INJURY PREVENTION GUIDANCE
# ============================================================================
INJURY_GUIDES = {
    "shin_splints": {
        "title": "Shin Splints",
        "summary": "Pain along the inner edge of the shinbone, common in new runners increasing mileage too quickly.",
        "actions": [
            "Reduce mileage by 30-50% for 1-2 weeks",
            "Ice 15 min after runs",
            "Calf raises 3x15 daily",
            "Check shoe wear — replace every 600-800km",
            "Run on softer surfaces when possible",
        ],
    },
    "runners_knee": {
        "title": "Runner's Knee",
        "summary": "Pain around or behind the kneecap, often from weak hips/glutes or overuse.",
        "actions": [
            "Stop running until pain-free walking",
            "Strengthen glutes: clamshells, bridges, single-leg squats",
            "Foam roll quads and IT band",
            "Replace 1-2 runs with cycling or swimming",
            "See a physio if pain persists >2 weeks",
        ],
    },
    "achilles": {
        "title": "Achilles Pain",
        "summary": "Stiffness/pain in the Achilles tendon, often from sudden mileage spikes or speedwork.",
        "actions": [
            "Eccentric heel drops: 3x15 daily",
            "Skip all speedwork for 2-3 weeks",
            "Reduce mileage 30%+",
            "Avoid hills temporarily",
            "Warm up thoroughly before runs",
        ],
    },
    "it_band": {
        "title": "IT Band Pain",
        "summary": "Sharp pain on the outside of the knee, often when running downhill or on cambered roads.",
        "actions": [
            "Rest from running 5-10 days",
            "Foam roll lateral quad (not the IT band itself)",
            "Hip abductor strength: side leg raises, clamshells",
            "Avoid downhill running during recovery",
            "Cross-train with swimming or elliptical",
        ],
    },
}


@api.get("/injuries/guides")
async def get_injury_guides():
    return {"guides": INJURY_GUIDES}


# ============================================================================
# HEALTH CHECK + SUPABASE STATUS
# ============================================================================
@api.get("/")
async def root():
    return {
        "service": "Stride42 API",
        "status": "running",
        "supabase_configured": SUPABASE_CONFIGURED,
        "llm_configured": bool(EMERGENT_LLM_KEY),
    }


@api.get("/health")
async def health():
    return {"ok": True, "timestamp": datetime.now(timezone.utc).isoformat()}


# ============================================================================
# APP SETUP
# ============================================================================
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)
logger.info(f"Stride42 API ready. Supabase configured: {SUPABASE_CONFIGURED}")
