import { describe, expect, it } from 'vitest'
import { exportJson, looksLikeSecret, parseImport, sanitizeClubData, today } from './data.js'
import { buildSampleData } from '../data/sampleClub.js'

describe('sanitizeClubData', () => {
  it('rejects non-Genera input', () => {
    expect(sanitizeClubData(null).ok).toBe(false)
    expect(sanitizeClubData({ accounts: [] }).ok).toBe(false)
  })

  it('drops unknown fields so stray secrets are never stored', () => {
    const res = sanitizeClubData({
      accounts: [{ id: 'a', serviceName: 'X', password: 'hunter2', recoveryCodes: ['1'] }],
      accessEntries: [],
      tasks: [],
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.data.accounts[0]).not.toHaveProperty('password')
    expect(res.data.accounts[0]).not.toHaveProperty('recoveryCodes')
    expect(res.data.accounts[0].category).toBe('Other')
    expect(res.data.accounts[0].ownershipStatus).toBe('unclear')
  })

  it('drops access entries for missing accounts and done tasks without a note', () => {
    const res = sanitizeClubData({
      accounts: [{ id: 'a', serviceName: 'X' }],
      accessEntries: [
        { id: 'e1', accountId: 'a', personOrRole: 'Sam' },
        { id: 'e2', accountId: 'missing', personOrRole: 'Lee' },
      ],
      tasks: [{ id: 't1', title: 'Do it', status: 'done', verificationNote: '' }],
    })
    if (!res.ok) throw new Error('expected ok')
    expect(res.data.accessEntries.map((e) => e.id)).toEqual(['e1'])
    expect(res.data.tasks[0].status).toBe('todo')
  })

  it('reports invalid JSON', () => {
    expect(parseImport('{nope').ok).toBe(false)
  })

  it('accepts the sample data', () => {
    const s = buildSampleData()
    const res = sanitizeClubData(s)
    if (!res.ok) throw new Error(res.error)
    expect(res.data.accounts).toHaveLength(10)
    expect(res.data.accessEntries).toHaveLength(s.accessEntries.length)
    expect(res.data.tasks).toHaveLength(s.tasks.length)
  })
})

describe('looksLikeSecret', () => {
  it('flags pasted passwords and codes', () => {
    expect(looksLikeSecret('password: hunter2')).toBe(true)
    expect(looksLikeSecret('The PIN is 4321')).toBe(true)
    expect(looksLikeSecret('backup codes = 1234 5678')).toBe(true)
  })
  it('allows normal notes', () => {
    expect(looksLikeSecret('Ask Leo to reset the password next week')).toBe(false)
    expect(looksLikeSecret('Logged in as new president on Nov 20')).toBe(false)
  })
})

describe('today', () => {
  it('formats a local date', () => {
    expect(today(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('export/import round trip', () => {
  it('re-imports an export unchanged', () => {
    const s = buildSampleData()
    const res = parseImport(exportJson(s))
    expect(res).toEqual({ ok: true, data: s })
  })
})
