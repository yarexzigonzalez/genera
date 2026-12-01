import { HttpError } from './http.js'

export type ServerEnvName =
  | 'GROQ_API_KEY'
  | 'VITE_SUPABASE_URL'
  | 'VITE_SUPABASE_ANON_KEY'
  | 'SUPABASE_SERVICE_ROLE_KEY'
  | 'TURNSTILE_SECRET_KEY'

/** Reads a server environment variable. Never logs or returns the value. */
export function env(name: ServerEnvName): string {
  const value = process.env[name]
  if (!value) throw new HttpError(500, `The server is missing the ${name} setting.`)
  return value
}
