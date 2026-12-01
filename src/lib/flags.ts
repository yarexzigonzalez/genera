import type { AccessEntry, Account, Task } from '../types.js'
import { makeTaskId } from './rules.js'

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

/**
 * A former officer counts as still having access until someone has marked
 * "Confirm {person} was removed" done with a verification note.
 */
export function isFormerWithAccess(e: AccessEntry, tasks: Task[] = []): boolean {
  if (e.officerStatus !== 'former') return false
  if (e.decision !== 'remove') return true
  const confirmId = makeTaskId('confirm-removed', e.accountId, e.id)
  return !tasks.some((t) => t.id === confirmId && t.status === 'done')
}

export function accountFlags(account: Account, entries: AccessEntry[], tasks: Task[] = []): FlagKey[] {
  const flags: FlagKey[] = []
  if (account.ownershipStatus === 'unclear' || !account.responsibleOwner.trim()) flags.push('owner_unclear')
  if (account.ownershipStatus === 'former_officer') flags.push('former_owner')
  if (account.incomingAccess === 'unconfirmed') flags.push('incoming_unconfirmed')
  if (account.recoveryStatus !== 'current') flags.push('recovery_outdated')
  if (entries.some((e) => e.accountId === account.id && isFormerWithAccess(e, tasks))) flags.push('former_access')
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

/**
 * Plain-language explanation of each flag: the rule that raised it, why it matters,
 * and what to do. Shown without AI, given to the agent as facts, and used as the
 * fallback whenever the AI is unavailable.
 */
export const FLAG_INFO: Record<FlagKey, { rule: string; why: string; fix: string[] }> = {
  owner_unclear: {
    rule: 'Ownership is marked "unclear", or nobody is listed as responsible.',
    why: "If nobody knows who owns an account, nobody can pay for it, recover it, or hand it over when officers change.",
    fix: [
      'Ask outgoing officers who created the account and which email it signs in with.',
      'Write the owner (a person or a role) on the account and set ownership to "Confirmed".',
      'If it belongs to someone personally, plan to move it to a club email.',
    ],
  },
  former_owner: {
    rule: 'Ownership is marked "A former officer".',
    why: 'A graduating or departed officer can become unreachable, lose the login, or delete the account, and the club would have no way back in.',
    fix: [
      'Ask the former officer to transfer ownership (or the admin role) to a current officer or a club email.',
      'Log in as the new owner to check the transfer worked, then update the account.',
    ],
  },
  incoming_unconfirmed: {
    rule: 'Nobody has confirmed the incoming leader can log in.',
    why: "Handover isn't finished until the new leader has actually signed in. Problems are much easier to fix while the old officers are still around.",
    fix: ['Have the incoming leader sign in on their own device.', 'Mark the checklist task done with a note like "Logged in as new president on Nov 20".'],
  },
  recovery_outdated: {
    rule: "The recovery email/phone belongs to a former officer, or nobody knows whose it is.",
    why: "Password resets and security codes go to the recovery contact. If it's an old officer's phone or email, only they can get the club back in.",
    fix: [
      "Change the recovery email/phone to a current officer's or a shared club address.",
      "Don't write the new contact in Genera. Just record that it was updated and by whom.",
    ],
  },
  former_access: {
    rule: "A former officer is on the access list and their removal hasn't been confirmed.",
    why: 'Former officers who keep access can post, spend money, or change settings after they have left, even by accident.',
    fix: [
      'Decide whether they keep access. If not, set the decision to "Remove access".',
      'Remove them in the service itself, then mark "Confirm … was removed" done with a note.',
    ],
  },
}
