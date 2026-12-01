// POST /api/agent — the Genera AI agent.
// Verifies the Supabase session, loads the club AS that officer (RLS applies),
// enforces limits, then streams the agent's steps, proposals, and answer as NDJSON.
import { loadClubData } from '../src/lib/cloud/supabaseData.js'
import type { AgentEvent } from '../src/lib/agent/protocol.js'
import { GLOBAL_DAILY_LIMITS, MODELS, perUserDailyLimit } from '../server/agent/limits.js'
import { groqClient } from '../server/agent/model.js'
import { handleAgentRequest, parseAgentRequest } from '../server/agent/handle.js'
import { env } from '../server/env.js'
import { HttpError, errorResponse, readJson } from '../server/http.js'
import { adminClient, requireUser } from '../server/supabase.js'

export async function POST(request: Request): Promise<Response> {
  let prepared
  try {
    const { user, db } = await requireUser(request)
    const req = parseAgentRequest(await readJson(request, 16_000))

    const { data: profile } = await db.from('profiles').select('ai_opt_in_at, human_verified_at').eq('user_id', user.id).maybeSingle()
    if (!profile?.ai_opt_in_at) throw new HttpError(403, 'Turn on Genera AI first.')
    if (!profile.human_verified_at) throw new HttpError(403, 'HUMAN_CHECK_REQUIRED')

    let data
    try {
      data = await loadClubData(db, req.clubId) // as the officer: RLS hides clubs they're not in
    } catch {
      throw new HttpError(404, "You don't have access to that club.")
    }
    const apiKey = env('GROQ_API_KEY')
    prepared = { req, data, apiKey, userId: user.id }
  } catch (e) {
    return errorResponse(e)
  }

  const { req, data, apiKey, userId } = prepared
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: AgentEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + '\n'))
      try {
        await handleAgentRequest(req, {
          data,
          emit,
          agentModel: groqClient({ apiKey, model: MODELS.agent, reasoningEffort: 'low' }),
          lightModel: groqClient({ apiKey, model: MODELS.light, reasoningEffort: 'low' }),
          guard: groqClient({ apiKey, model: MODELS.guard }),
          // The service-role key is used ONLY for these counters, never for agent tools.
          checkQuota: async (bucket) => {
            const { data: q, error } = await adminClient().rpc('check_ai_quota', {
              p_user: userId,
              p_bucket: bucket,
              p_user_limit: perUserDailyLimit(),
              p_global_runs: GLOBAL_DAILY_LIMITS[bucket].runs,
              p_global_tokens: GLOBAL_DAILY_LIMITS[bucket].tokens,
            })
            if (error) throw new Error(error.message)
            return q as { allowed: boolean; reason?: 'user' | 'global' }
          },
          recordUsage: async (bucket, tokens) => {
            const { error } = await adminClient().rpc('record_ai_usage', { p_user: userId, p_bucket: bucket, p_tokens: Math.round(tokens) })
            if (error) console.error('Could not record AI usage:', error.message)
          },
        })
      } catch (e) {
        console.error(e)
        emit({ type: 'error', text: 'Genera ran into a problem. Please try again.' })
      } finally {
        emit({ type: 'done' })
        controller.close()
      }
    },
  })
  return new Response(stream, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } })
}
