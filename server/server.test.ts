import { describe, expect, it, vi } from 'vitest'
import { HttpError, bearerToken, errorResponse, readJson } from './http.js'
import { verifyTurnstile } from './turnstile.js'

describe('http helpers', () => {
  it('reads bearer tokens', () => {
    expect(bearerToken(new Request('http://x', { headers: { authorization: 'Bearer abc.def' } }))).toBe('abc.def')
    expect(bearerToken(new Request('http://x'))).toBeNull()
  })

  it('refuses oversized or invalid JSON bodies', async () => {
    await expect(readJson(new Request('http://x', { method: 'POST', body: 'x'.repeat(50) }), 10)).rejects.toMatchObject({ status: 413 })
    await expect(readJson(new Request('http://x', { method: 'POST', body: '[1]' }), 100)).rejects.toMatchObject({ status: 400 })
    expect(await readJson(new Request('http://x', { method: 'POST', body: '{"a":1}' }), 100)).toEqual({ a: 1 })
  })

  it('never leaks internal errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = errorResponse(new Error('secret db detail'))
    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain('secret db detail')
    expect((await errorResponse(new HttpError(401, 'Please sign in first.')).json()).error).toBe('Please sign in first.')
  })
})

describe('verifyTurnstile', () => {
  it('passes the secret and token to Cloudflare and reads the result', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const form = init?.body as URLSearchParams
      expect(form.get('secret')).toBe('s3cret')
      expect(form.get('response')).toBe('tok')
      return new Response(JSON.stringify({ success: true }))
    })
    expect(await verifyTurnstile('tok', 's3cret', '1.2.3.4', fetchImpl as typeof fetch)).toEqual({ ok: true, errors: [] })
  })

  it('fails closed on errors and empty tokens', async () => {
    const failing = vi.fn(async () => new Response(JSON.stringify({ success: false, 'error-codes': ['timeout-or-duplicate'] })))
    expect(await verifyTurnstile('tok', 's', undefined, failing as typeof fetch)).toEqual({ ok: false, errors: ['timeout-or-duplicate'] })
    const broken = vi.fn(async () => {
      throw new Error('down')
    })
    expect((await verifyTurnstile('tok', 's', undefined, broken as typeof fetch)).ok).toBe(false)
    expect((await verifyTurnstile('', 's')).ok).toBe(false)
  })
})
