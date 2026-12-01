/** Small helpers shared by the Vercel functions in /api. */

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Reads a JSON body, refusing anything larger than `maxChars`. */
export async function readJson(request: Request, maxChars: number): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (text.length > maxChars) throw new HttpError(413, 'That request is too large.')
  try {
    const value: unknown = JSON.parse(text || '{}')
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error()
    return value as Record<string, unknown>
  } catch {
    throw new HttpError(400, 'Invalid request.')
  }
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') ?? ''
  const match = header.match(/^Bearer\s+(\S+)$/i)
  return match ? match[1] : null
}

export function clientIp(request: Request): string | undefined {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined
}

/** Turns any thrown error into a safe JSON response (no stack traces or secrets). */
export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return json(e.status, { error: e.message })
  console.error(e)
  return json(500, { error: 'Something went wrong on our side. Please try again.' })
}
