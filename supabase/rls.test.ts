// Runs the real migration in PGlite (Postgres compiled to WASM) and checks the
// row-level security rules by acting as different signed-in officers.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const MIGRATIONS = new URL('./migrations/', import.meta.url)

// Just enough of Supabase's auth setup for the migration to run.
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
`

const A = { id: '00000000-0000-0000-0000-00000000000a', email: 'sam@westbrook.edu' }
const B = { id: '00000000-0000-0000-0000-00000000000b', email: 'maya@westbrook.edu' }
const C = { id: '00000000-0000-0000-0000-00000000000c', email: 'stranger@example.com' }

let db: PGlite

/** Runs SQL as a signed-in user (or anon / service_role) and returns the rows. */
async function as<T = Record<string, unknown>>(
  who: { id: string; email: string } | 'anon' | 'service_role',
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  await db.exec('reset role')
  if (who === 'anon' || who === 'service_role') {
    await db.query(`select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)`)
    await db.exec(`set role ${who}`)
  } else {
    await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)`, [
      who.id,
      JSON.stringify({ sub: who.id, email: who.email }),
    ])
    await db.exec('set role authenticated')
  }
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}

const ACCOUNT_INSERT = `insert into public.accounts (club_id, id, service_name, category, ownership_status, incoming_access, recovery_status)
  values ($1, $2, $3, 'Email', 'confirmed', 'confirmed', 'current')`

let clubA: string

beforeAll(async () => {
  db = new PGlite()
  await db.exec(SUPABASE_STUB)
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'))
  }
  for (const u of [A, B, C]) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{"full_name":"Test"}')`, [u.id, u.email])
  }
  const [row] = await as<{ create_club: string }>(A, `select public.create_club('Westbrook Robotics Club')`)
  clubA = row.create_club
  await as(A, ACCOUNT_INSERT, [clubA, 'gmail', 'Club Gmail'])
}, 60_000)

describe('Genera RLS', () => {
  it('creates a profile for each new user', async () => {
    const rows = await db.query<{ email: string }>('select email from public.profiles order by email')
    expect(rows.rows.map((r) => r.email)).toEqual([B.email, A.email, C.email].sort())
  })

  it('lets the club owner read their club and its accounts', async () => {
    expect(await as(A, 'select id from public.clubs')).toHaveLength(1)
    expect(await as(A, 'select id from public.accounts')).toEqual([{ id: 'gmail' }])
  })

  it('hides other clubs from non-members', async () => {
    expect(await as(B, 'select id from public.clubs')).toEqual([])
    expect(await as(B, 'select id from public.accounts')).toEqual([])
    expect(await as(B, 'select * from public.club_members')).toEqual([])
  })

  it("blocks writing into a club you don't belong to", async () => {
    await expect(as(B, ACCOUNT_INSERT, [clubA, 'hack', 'Nope'])).rejects.toThrow(/row-level security/)
    expect(await as(B, `update public.accounts set notes = 'x' where club_id = $1 returning id`, [clubA])).toEqual([])
    expect(await as(B, `delete from public.accounts where club_id = $1 returning id`, [clubA])).toEqual([])
  })

  it('gives signed-out visitors (anon) nothing', async () => {
    await expect(as('anon', 'select * from public.clubs')).rejects.toThrow(/permission denied/)
    await expect(as('anon', 'select * from public.accounts')).rejects.toThrow(/permission denied/)
  })

  it('adds an invited officer when they sign in with that email', async () => {
    await as(A, `insert into public.club_invites (club_id, email) values ($1, $2)`, [clubA, B.email])
    const [res] = await as<{ accept_my_invites: number }>(B, 'select public.accept_my_invites()')
    expect(res.accept_my_invites).toBe(1)
    expect(await as(B, 'select id from public.accounts')).toEqual([{ id: 'gmail' }])
    const roster = await as<{ email: string; role: string }>(B, 'select email, role from public.club_roster($1)', [clubA])
    expect(roster).toEqual([
      { email: A.email, role: 'owner' },
      { email: B.email, role: 'officer' },
    ])
  })

  it("doesn't let strangers accept someone else's invite or read the roster", async () => {
    await as(A, `insert into public.club_invites (club_id, email) values ($1, 'someone@else.edu')`, [clubA])
    const [res] = await as<{ accept_my_invites: number }>(C, 'select public.accept_my_invites()')
    expect(res.accept_my_invites).toBe(0)
    expect(await as(C, 'select id from public.clubs')).toEqual([])
    await expect(as(C, 'select * from public.club_roster($1)', [clubA])).rejects.toThrow(/Not a member/)
  })

  it('refuses a done task without a verification note', async () => {
    const insert = `insert into public.tasks (club_id, id, title, category, priority, status, verification_note, source)
      values ($1, $2, 'Confirm owner', 'Account access & ownership', 'high', 'done', $3, 'auto')`
    await expect(as(A, insert, [clubA, 't1', '  '])).rejects.toThrow(/tasks_done_needs_note/)
    expect(await as(A, insert + ' returning id', [clubA, 't2', 'Logged in Nov 20'])).toEqual([{ id: 't2' }])
  })

  it('only lets members (not officers) delete the club if they own it', async () => {
    expect(await as(B, 'delete from public.clubs where id = $1 returning id', [clubA])).toEqual([])
    expect(await as(A, 'select id from public.clubs')).toHaveLength(1)
  })

  it("lets users opt into AI but not mark themselves human-verified", async () => {
    expect(await as(B, `update public.profiles set ai_opt_in_at = now() where user_id = $1 returning user_id`, [B.id])).toHaveLength(1)
    await expect(as(B, `update public.profiles set human_verified_at = now() where user_id = $1`, [B.id])).rejects.toThrow(
      /permission denied/,
    )
    expect(await as(B, `select user_id from public.profiles`)).toEqual([{ user_id: B.id }])
  })

  it('keeps the AI quota server-only, checks without counting, and enforces both caps', async () => {
    await expect(as(B, `select public.check_ai_quota($1, 'agent', 5, 5, 1000)`, [B.id])).rejects.toThrow(/permission denied/)
    await expect(as(B, `select public.record_ai_usage($1, 'agent', 10)`, [B.id])).rejects.toThrow(/permission denied/)
    await expect(as(B, 'select * from public.ai_usage')).rejects.toThrow(/permission denied/)

    const check = async (user: string, bucket: string, perUser: number, runs: number, tokens: number) =>
      (await as<{ q: { allowed: boolean; reason?: string } }>('service_role', `select public.check_ai_quota($1, $2, $3, $4, $5) as q`, [user, bucket, perUser, runs, tokens]))[0].q
    const record = (user: string, bucket: string, tokens: number) =>
      as('service_role', `select public.record_ai_usage($1, $2, $3)`, [user, bucket, tokens])

    // Checking alone never counts.
    for (let i = 0; i < 5; i++) expect((await check(A.id, 'agent', 2, 10, 10_000)).allowed).toBe(true)

    // The per-officer cap counts every bucket together.
    await record(A.id, 'agent', 100)
    await record(A.id, 'light', 100)
    expect(await check(A.id, 'agent', 2, 10, 10_000)).toMatchObject({ allowed: false, reason: 'user' })
    expect((await check(B.id, 'agent', 2, 10, 10_000)).allowed).toBe(true)

    // App-wide caps: requests per bucket, and tokens per bucket.
    expect(await check(B.id, 'agent', 50, 1, 10_000)).toMatchObject({ allowed: false, reason: 'global' })
    await record(B.id, 'agent', 900)
    expect(await check(C.id, 'agent', 50, 10, 1000)).toMatchObject({ allowed: false, reason: 'global' })
    expect((await check(C.id, 'light', 50, 10, 1000)).allowed).toBe(true)

    const rows = await as<{ runs: number; tokens: number }>('service_role', `select runs, tokens from public.ai_usage where user_id = $1 and bucket = 'agent'`, [B.id])
    expect(rows).toEqual([{ runs: 1, tokens: 900 }])
  })

})
