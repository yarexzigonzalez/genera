import { describe, expect, it } from 'vitest'
import { buildSampleData } from '../../data/sampleClub.js'
import { syncTasks } from '../rules.js'
import { applyProposal, explainWithoutAI, intakeChanges } from './apply.js'
import type { IntakeItem } from './protocol.js'

const data = () => syncTasks(buildSampleData())
let n = 0
const id = (prefix = 'id') => `${prefix}-${++n}`

describe('applyProposal', () => {
  it('turns an approved task into a to-do manual task marked as suggested', () => {
    const r = applyProposal(data(), { kind: 'task', id: 'p1', title: 'Back up Discord roles', category: 'Recovery & admin continuity', priority: 'low', accountId: 'discord', reason: 'x' }, id)
    expect(r).toMatchObject({ ok: true, change: { kind: 'task', task: { status: 'todo', source: 'manual', aiSuggested: true, accountId: 'discord', verificationNote: '' } } })
  })

  it('refuses stale or duplicate proposals', () => {
    expect(applyProposal(data(), { kind: 'task', id: 'p', title: 'Confirm who owns Linktree', category: 'Account access & ownership', priority: 'high', accountId: '', reason: '' }, id).ok).toBe(false)
    expect(applyProposal(data(), { kind: 'access', id: 'p', accessEntryId: 'gone', accountId: 'gmail', changes: { decision: 'remove' }, summary: '', reason: '' }, id).ok).toBe(false)
    expect(applyProposal(data(), { kind: 'account', id: 'p', accountId: 'gone', changes: {}, summary: '', reason: '' }, id).ok).toBe(false)
  })

  it('applies access and account changes on top of current data', () => {
    const access = applyProposal(data(), { kind: 'access', id: 'p', accessEntryId: 'instagram-0', accountId: 'instagram', changes: { decision: 'remove' }, summary: '', reason: '' }, id)
    expect(access).toMatchObject({ ok: true, change: { kind: 'access', entry: { id: 'instagram-0', personOrRole: 'Leo Park (former Social Media Chair)', decision: 'remove', aiSuggested: true } } })
    const account = applyProposal(data(), { kind: 'account', id: 'p', accountId: 'linktree', changes: { responsibleOwner: 'Social Media Chair' }, summary: '', reason: '' }, id)
    expect(account).toMatchObject({ ok: true, change: { kind: 'account', account: { id: 'linktree', serviceName: 'Linktree', responsibleOwner: 'Social Media Chair', aiSuggested: true } } })
  })
})

describe('intakeChanges', () => {
  const item = (o: Partial<IntakeItem>): IntakeItem => ({
    serviceName: 'Zoom', category: 'Communication', purpose: 'Meetings', responsibleOwner: 'President', ownershipStatus: 'unclear',
    incomingAccess: 'unconfirmed', recoveryStatus: 'unknown', access: [{ personOrRole: 'Sam Okafor', officerStatus: 'current' }], ...o,
  })

  it('creates a new account with its people', () => {
    const c = intakeChanges(data(), item({}), id)
    expect(c.account).toMatchObject({ serviceName: 'Zoom', aiSuggested: true, notes: '' })
    expect(c.entries).toEqual([expect.objectContaining({ accountId: c.account!.id, personOrRole: 'Sam Okafor', decision: 'undecided', accessReviewed: false })])
  })

  it('only adds new people to an account the club already has', () => {
    const c = intakeChanges(
      data(),
      item({ serviceName: 'Instagram', match: { accountId: 'instagram', serviceName: 'Instagram (@westbrookbots)' }, access: [{ personOrRole: 'leo park (former social media chair)', officerStatus: 'former' }, { personOrRole: 'Ana Lopez', officerStatus: 'current' }] }),
      id,
    )
    expect(c.account).toBeUndefined()
    expect(c.entries.map((e) => e.personOrRole)).toEqual(['Ana Lopez'])
  })
})

it('explains a flag without AI', () => {
  expect(explainWithoutAI(data(), 'gmail', 'recovery_outdated')).toMatch(/Recovery contact outdated — Gmail[\s\S]*What to do/)
})
