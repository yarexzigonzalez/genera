// End-to-end check of the app's data code against a real Supabase (local or a test project).
// Skipped unless these are set (never point it at production data):
//   SUPABASE_IT_URL, SUPABASE_IT_ANON_KEY, SUPABASE_IT_SERVICE_KEY
// Local: `npx supabase start`, then copy the values from `npx supabase status`.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildSampleData } from '../src/data/sampleClub.js'
import { diffClubData } from '../src/lib/cloud/rows.js'
import { applyClubDiff, loadClubData } from '../src/lib/cloud/supabaseData.js'
import { emptyData } from '../src/lib/data.js'
import { syncTasks } from '../src/lib/rules.js'

const URL_ = process.env.SUPABASE_IT_URL
const ANON = process.env.SUPABASE_IT_ANON_KEY
const SERVICE = process.env.SUPABASE_IT_SERVICE_KEY
const enabled = Boolean(URL_ && ANON && SERVICE)

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const stamp = Date.now()
const emails = { a: `it-a-${stamp}@genera.test`, b: `it-b-${stamp}@genera.test`, c: `it-c-${stamp}@genera.test` }

async function signedIn(email: string): Promise<{ db: SupabaseClient; token: string; id: string }> {
  const admin = createClient(URL_!, SERVICE!, opts)
  const password = `It-${stamp}-${Math.random().toString(36).slice(2)}`
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: email.split('@')[0] } })
  if (created.error) throw created.error
  const db = createClient(URL_!, ANON!, opts)
  const { data, error } = await db.auth.signInWithPassword({ email, password })
  if (error) throw error
  return { db, token: data.session!.access_token, id: data.user!.id }
}

describe.skipIf(!enabled)('Supabase integration', () => {
  let a: Awaited<ReturnType<typeof signedIn>>
  let b: Awaited<ReturnType<typeof signedIn>>
  let c: Awaited<ReturnType<typeof signedIn>>
  let clubId: string

  beforeAll(async () => {
    ;[a, b, c] = await Promise.all([signedIn(emails.a), signedIn(emails.b), signedIn(emails.c)])
  }, 30_000)

  it('creates a club and round-trips the demo data through the API', async () => {
    const { data, error } = await a.db.rpc('create_club', { p_name: 'IT Club' })
    expect(error).toBeNull()
    clubId = data as string
    const demo = syncTasks({ ...buildSampleData(), clubName: 'IT Club' })
    await applyClubDiff(a.db, clubId, diffClubData({ ...emptyData(), clubName: 'IT Club' }, demo))
    const loaded = syncTasks(await loadClubData(a.db, clubId))
    expect(loaded.accounts.map((x) => x.id).sort()).toEqual(demo.accounts.map((x) => x.id).sort())
    expect(loaded.accessEntries).toHaveLength(demo.accessEntries.length)
    expect(loaded.tasks.map((t) => t.id).sort()).toEqual(demo.tasks.map((t) => t.id).sort())
    expect(loaded.tasks.filter((t) => t.status === 'done')).toHaveLength(demo.tasks.filter((t) => t.status === 'done').length)
  })

  it('applies edits and deletes as a diff', async () => {
    const before = await loadClubData(a.db, clubId)
    const after = structuredClone(before)
    after.accounts = after.accounts.filter((x) => x.id !== 'linktree')
    after.accounts = after.accounts.map((x) => (x.id === 'venmo' ? { ...x, responsibleOwner: 'Maya Chen (Treasurer)' } : x))
    after.clubName = 'IT Club Renamed'
    await applyClubDiff(a.db, clubId, diffClubData(before, after))
    const reloaded = await loadClubData(a.db, clubId)
    expect(reloaded.clubName).toBe('IT Club Renamed')
    expect(reloaded.accounts.find((x) => x.id === 'linktree')).toBeUndefined()
    expect(reloaded.accounts.find((x) => x.id === 'venmo')?.responsibleOwner).toBe('Maya Chen (Treasurer)')
  })

  it('lists my clubs with the embedded club name (as the header menu does)', async () => {
    const { data, error } = await a.db.from('club_members').select('role, clubs(id, name)').eq('user_id', a.id)
    expect(error).toBeNull()
    expect(data).toEqual([{ role: 'owner', clubs: { id: clubId, name: 'IT Club Renamed' } }])
  })

  it('shares a club by email invite, and keeps everyone else out', async () => {
    await expect(loadClubData(b.db, clubId)).rejects.toThrow()
    expect((await a.db.from('club_invites').insert({ club_id: clubId, email: emails.b })).error).toBeNull()
    const joined = await b.db.rpc('accept_my_invites')
    expect(joined.data).toBe(1)
    expect((await loadClubData(b.db, clubId)).accounts.length).toBeGreaterThan(0)
    const roster = await b.db.rpc('club_roster', { p_club: clubId })
    expect((roster.data as Array<{ email: string }>).map((r) => r.email).sort()).toEqual([emails.a, emails.b].sort())
    await expect(loadClubData(c.db, clubId)).rejects.toThrow()
    expect((await c.db.from('accounts').select('id').eq('club_id', clubId)).data).toEqual([])
  })

  it('refuses a done task without a verification note', async () => {
    const res = await a.db.from('tasks').insert({
      club_id: clubId, id: 'it-bad', title: 'x', category: 'Account access & ownership', priority: 'low', status: 'done', source: 'manual',
    })
    expect(res.error?.message).toMatch(/tasks_done_needs_note/)
  })

  it('keeps human verification and the AI quota server-only', async () => {
    const self = await b.db.from('profiles').update({ human_verified_at: new Date().toISOString() }).eq('user_id', b.id)
    expect(self.error?.message).toMatch(/permission denied/)
    const args = { p_user: b.id, p_bucket: 'agent', p_user_limit: 1, p_global_runs: 100, p_global_tokens: 100_000 }
    expect((await b.db.rpc('check_ai_quota', args)).error).not.toBeNull()
    expect((await b.db.rpc('record_ai_usage', { p_user: b.id, p_bucket: 'agent', p_tokens: 1 })).error).not.toBeNull()
    const admin = createClient(URL_!, SERVICE!, opts)
    expect((await admin.rpc('check_ai_quota', args)).data).toMatchObject({ allowed: true })
    expect((await admin.rpc('check_ai_quota', args)).data).toMatchObject({ allowed: true }) // checking doesn't count
    expect((await admin.rpc('record_ai_usage', { p_user: b.id, p_bucket: 'agent', p_tokens: 500 })).error).toBeNull()
    expect((await admin.rpc('check_ai_quota', args)).data).toMatchObject({ allowed: false, reason: 'user' })
  })

  it('verifies a human check through the real /api/verify-human handler', async () => {
    process.env.VITE_SUPABASE_URL = URL_
    process.env.VITE_SUPABASE_ANON_KEY = ANON
    process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE
    process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA' // Cloudflare's "always passes" test secret
    const { POST } = await import('../api/verify-human.js')
    const unauth = await POST(new Request('http://x/api/verify-human', { method: 'POST', body: '{"token":"t"}' }))
    expect(unauth.status).toBe(401)
    const res = await POST(
      new Request('http://x/api/verify-human', {
        method: 'POST',
        headers: { authorization: `Bearer ${c.token}` },
        body: JSON.stringify({ token: 'XXXX.DUMMY.TOKEN.XXXX' }),
      }),
    )
    expect(res.status).toBe(200)
    const { data } = await c.db.from('profiles').select('human_verified_at').eq('user_id', c.id).single()
    expect(data?.human_verified_at).toBeTruthy()
  }, 20_000)
})
