/** Server-side check of a Cloudflare Turnstile token. */
export async function verifyTurnstile(
  token: string,
  secret: string,
  remoteIp?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; errors: string[] }> {
  if (!token || token.length > 2048) return { ok: false, errors: ['missing-input-response'] }
  const form = new URLSearchParams({ secret, response: token })
  if (remoteIp) form.set('remoteip', remoteIp)
  try {
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
    const body = (await res.json()) as { success?: boolean; 'error-codes'?: string[] }
    return { ok: body.success === true, errors: body['error-codes'] ?? [] }
  } catch {
    return { ok: false, errors: ['network-error'] }
  }
}
