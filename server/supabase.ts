import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { env } from './env.js'
import { HttpError, bearerToken } from './http.js'

const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

/** A client that acts AS the signed-in officer, so row-level security scopes every query. */
export function userClient(accessToken: string): SupabaseClient {
  return createClient(env('VITE_SUPABASE_URL'), env('VITE_SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: NO_SESSION,
  })
}

/**
 * Service-role client: bypasses RLS. Used ONLY for the AI usage counter and for
 * recording a passed human check. Never used by agent tools.
 */
export function adminClient(): SupabaseClient {
  return createClient(env('VITE_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: NO_SESSION })
}

export interface SignedIn {
  user: User
  db: SupabaseClient
}

/** Verifies the Supabase session sent as `Authorization: Bearer <access token>`. */
export async function requireUser(request: Request): Promise<SignedIn> {
  const token = bearerToken(request)
  if (!token) throw new HttpError(401, 'Please sign in first.')
  const db = userClient(token)
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Your session has expired. Please sign in again.')
  return { user: data.user, db }
}
