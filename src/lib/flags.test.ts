import { describe, expect, it } from 'vitest'
import type { AccessEntry, Account, Task } from '../types.js'
import { accountFlags, matchesFlagFilter } from './flags.js'

const base: Account = {
  id: 'a',
  serviceName: 'Instagram',
  category: 'Social Media',
  purpose: '',
  responsibleOwner: 'President',
  ownershipStatus: 'confirmed',
  incomingAccess: 'confirmed',
  recoveryStatus: 'current',
  notes: '',
}
const entry = (o: Partial<AccessEntry>): AccessEntry => ({
  id: 'e',
  accountId: 'a',
  personOrRole: 'Leo',
  officerStatus: 'current',
  accessReviewed: true,
  decision: 'retain',
  ...o,
})

describe('accountFlags', () => {
  it('has no flags for a healthy account', () => {
    expect(accountFlags(base, [entry({})])).toEqual([])
  })

  it('flags each problem', () => {
    expect(
      accountFlags(
        { ...base, ownershipStatus: 'former_officer', incomingAccess: 'unconfirmed', recoveryStatus: 'unknown' },
        [entry({ officerStatus: 'former', decision: 'undecided' })],
      ),
    ).toEqual(['former_owner', 'incoming_unconfirmed', 'recovery_outdated', 'former_access'])
  })

  it('treats a blank owner as unclear', () => {
    expect(accountFlags({ ...base, responsibleOwner: '  ' }, [])).toEqual(['owner_unclear'])
  })

  it('keeps flagging a former officer marked for removal until the removal is verified', () => {
    const removed = entry({ officerStatus: 'former', decision: 'remove' })
    const confirm = { id: 'confirm-removed:a:e', status: 'todo', verificationNote: '' } as Task
    expect(accountFlags(base, [removed])).toEqual(['former_access'])
    expect(accountFlags(base, [removed], [confirm])).toEqual(['former_access'])
    expect(accountFlags(base, [removed], [{ ...confirm, status: 'done', verificationNote: 'Checked Nov 20' }])).toEqual([])
  })

  it('ignores former officers on other accounts', () => {
    expect(accountFlags(base, [entry({ accountId: 'b', officerStatus: 'former' })])).toEqual([])
  })
})

describe('matchesFlagFilter', () => {
  it('groups ownership problems', () => {
    expect(matchesFlagFilter(['former_owner'], 'ownership')).toBe(true)
    expect(matchesFlagFilter(['incoming_unconfirmed'], 'ownership')).toBe(false)
    expect(matchesFlagFilter([], 'any')).toBe(false)
    expect(matchesFlagFilter([], 'all')).toBe(true)
  })
})
