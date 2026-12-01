// POST /api/verify-human — checks a Cloudflare Turnstile token server-side and
// records that this signed-in officer passed the human check.
import { env } from '../server/env.js'
import { HttpError, clientIp, errorResponse, json, readJson } from '../server/http.js'
import { adminClient, requireUser } from '../server/supabase.js'
import { verifyTurnstile } from '../server/turnstile.js'

export async function POST(request: Request): Promise<Response> {
  try {
    const { user } = await requireUser(request)
    const body = await readJson(request, 4096)
    if (typeof body.token !== 'string') throw new HttpError(400, 'Missing human-check token.')
    const result = await verifyTurnstile(body.token, env('TURNSTILE_SECRET_KEY'), clientIp(request))
    if (!result.ok) throw new HttpError(403, "The human check didn't go through. Please try it again.")
    const { error } = await adminClient()
      .from('profiles')
      .upsert({ user_id: user.id, email: (user.email ?? '').toLowerCase(), human_verified_at: new Date().toISOString() }, { onConflict: 'user_id' })
    if (error) throw new Error(error.message)
    return json(200, { ok: true })
  } catch (e) {
    return errorResponse(e)
  }
}
