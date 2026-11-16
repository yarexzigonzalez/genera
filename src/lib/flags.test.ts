import { describe, expect, it } from 'vitest'
import type { AccessEntry, Account } from '../types'
import { accountFlags, matchesFlagFilter } from './flags'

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

  it('does not flag former officers marked for removal, or other accounts', () => {
    expect(accountFlags(base, [entry({ officerStatus: 'former', decision: 'remove' })])).toEqual([])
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
