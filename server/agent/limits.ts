/**
 * Groq free-tier budget, per model: 30 requests/min, 1K requests/day,
 * 8K tokens/min, 200K tokens/day. Tokens are the real bottleneck,
 * so the app-wide caps below stay well inside them.
 */
export const MODELS = {
  agent: 'openai/gpt-oss-120b',
  light: 'openai/gpt-oss-20b', // Smart Intake + "Explain this flag"
  guard: 'meta-llama/llama-prompt-guard-2-86m',
} as const

/**
 * Genera AI requests one officer can make per day (questions, explains, and
 * Smart Intake together). Only requests Groq actually answered count.
 * Change it here, or set GENERA_AI_DAILY_LIMIT_PER_USER in Vercel.
 */
export const PER_USER_DAILY_LIMIT = 50

/** The per-officer cap, with the optional env override (ignored unless a positive whole number). */
export function perUserDailyLimit(value: string | undefined = process.env.GENERA_AI_DAILY_LIMIT_PER_USER): number {
  const n = Number(value)
  return value && Number.isInteger(n) && n > 0 ? n : PER_USER_DAILY_LIMIT
}

/** Groq's free daily allowance per model. */
export const GROQ_FREE_PER_MODEL_PER_DAY = { requests: 1000, tokens: 200_000 } as const

/**
 * App-wide caps per model per day, for everyone together. Kept at 75% of
 * Groq's free tokens, with headroom for the small race between check and record.
 * An agent question makes up to MAX_AGENT_STEPS + 1 Groq calls, so 150 runs is at most 750 requests.
 */
export const GLOBAL_DAILY_LIMITS = {
  agent: { runs: 150, tokens: 150_000 },
  light: { runs: 400, tokens: 150_000 },
} as const

export const MAX_AGENT_STEPS = 4
export const MAX_TOOL_CALLS_PER_STEP = 3
export const MAX_OUTPUT_TOKENS = { agent: 700, explain: 450, intake: 1800 } as const
