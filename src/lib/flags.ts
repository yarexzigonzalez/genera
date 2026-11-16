import type { AccessEntry, Account } from '../types'

export const FLAG_KEYS = [
  'owner_unclear',
  'former_owner',
  'incoming_unconfirmed',
  'recovery_outdated',
  'former_access',
] as const
export type FlagKey = (typeof FLAG_KEYS)[number]

export const FLAG_LABELS: Record<FlagKey, string> = {
  owner_unclear: 'Missing/unclear owner',
  former_owner: 'Former officer owns',
  incoming_unconfirmed: 'Incoming access unconfirmed',
  recovery_outdated: 'Recovery contact outdated',
  former_access: 'Former officer still has access',
}

/** A former officer still has access unless the club has decided to remove them. */
export function isFormerWithAccess(e: AccessEntry): boolean {
  return e.officerStatus === 'former' && e.decision !== 'remove'
}

export function accountFlags(account: Account, entries: AccessEntry[]): FlagKey[] {
  const flags: FlagKey[] = []
  if (account.ownershipStatus === 'unclear' || !account.responsibleOwner.trim()) flags.push('owner_unclear')
  if (account.ownershipStatus === 'former_officer') flags.push('former_owner')
  if (account.incomingAccess === 'unconfirmed') flags.push('incoming_unconfirmed')
  if (account.recoveryStatus !== 'current') flags.push('recovery_outdated')
  if (entries.some((e) => e.accountId === account.id && isFormerWithAccess(e))) flags.push('former_access')
  return flags
}

/** Filters used on the Accounts page and by dashboard links (?flag=...). */
export type FlagFilter = 'all' | 'any' | 'ownership' | FlagKey

export const FLAG_FILTER_LABELS: Record<FlagFilter, string> = {
  all: 'All accounts',
  any: 'Any problem',
  ownership: 'Ownership problem',
  ...FLAG_LABELS,
}

export function matchesFlagFilter(flags: FlagKey[], filter: FlagFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'any':
      return flags.length > 0
    case 'ownership':
      return flags.includes('owner_unclear') || flags.includes('former_owner')
    default:
      return flags.includes(filter)
  }
}

export function isFlagFilter(v: string | null): v is FlagFilter {
  return v != null && v in FLAG_FILTER_LABELS
}
