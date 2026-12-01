/**
 * Groq free-tier budget (per model): 30 requests/min, 1K requests/day,
 * 8K tokens/min, 200K tokens/day. Tokens per minute is the real bottleneck,
 * so these caps keep Genera comfortably inside it.
 */
export const MODELS = {
  agent: 'openai/gpt-oss-120b',
  light: 'openai/gpt-oss-20b', // Smart Intake + "Explain this flag"
  guard: 'meta-llama/llama-prompt-guard-2-86m',
} as const

export const DAILY_LIMITS = {
  agent: { perUser: 6, global: 20 },
  light: { perUser: 15, global: 50 },
} as const

export const MAX_AGENT_STEPS = 4
export const MAX_TOOL_CALLS_PER_STEP = 3
export const MAX_OUTPUT_TOKENS = { agent: 700, explain: 450, intake: 1800 } as const
