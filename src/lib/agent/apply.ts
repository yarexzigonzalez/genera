/**
 * Turns an officer-approved agent proposal into a concrete change. Pure: the
 * caller saves the result. Everything is re-validated here, because what the
 * AI produced is never trusted as-is.
 */
import type { AccessEntry, Account, ClubData, Task } from '../../types.js'
import { looksLikeSecret } from '../data.js'
import { FLAG_INFO, FLAG_LABELS, type FlagKey } from '../flags.js'
import type { IntakeItem, Proposal } from './protocol.js'

export type Change = { kind: 'task'; task: Task } | { kind: 'access'; entry: AccessEntry } | { kind: 'account'; account: Account }
export type ApplyResult = { ok: true; change: Change } | { ok: false; error: string }

export function applyProposal(data: ClubData, p: Proposal, newId: () => string): ApplyResult {
  if (p.kind === 'task') {
    if (looksLikeSecret(p.title)) return { ok: false, error: 'This suggestion looks like it contains a secret.' }
    if (data.tasks.some((t) => t.title.toLowerCase() === p.title.toLowerCase())) return { ok: false, error: 'This task is already on the checklist.' }
    return {
      ok: true,
      change: {
        kind: 'task',
        task: {
          id: newId(),
          title: p.title,
          category: p.category,
          priority: p.priority,
          accountId: data.accounts.some((a) => a.id === p.accountId) ? p.accountId : '',
          status: 'todo', // never done: only a person can mark it done, with a note
          assignee: '',
          verificationNote: '',
          completedDate: '',
          source: 'manual',
          aiSuggested: true,
        },
      },
    }
  }
  if (p.kind === 'access') {
    const entry = data.accessEntries.find((e) => e.id === p.accessEntryId)
    if (!entry) return { ok: false, error: 'That person is no longer on the access list.' }
    return { ok: true, change: { kind: 'access', entry: { ...entry, ...p.changes, aiSuggested: true } } }
  }
  const account = data.accounts.find((a) => a.id === p.accountId)
  if (!account) return { ok: false, error: 'That account no longer exists.' }
  if (p.changes.responsibleOwner && looksLikeSecret(p.changes.responsibleOwner)) return { ok: false, error: 'This suggestion looks like it contains a secret.' }
  return { ok: true, change: { kind: 'account', account: { ...account, ...p.changes, aiSuggested: true } } }
}

/** What approving one Smart Intake item would add: a new account, or new people on an existing one. */
export function intakeChanges(data: ClubData, item: IntakeItem, newId: (prefix: string) => string): { account?: Account; entries: AccessEntry[] } {
  const existing = item.match && data.accounts.find((a) => a.id === item.match!.accountId)
  const account: Account | undefined = existing
    ? undefined
    : {
        id: newId('acct'),
        serviceName: item.serviceName,
        category: item.category,
        purpose: item.purpose,
        responsibleOwner: item.responsibleOwner,
        ownershipStatus: item.ownershipStatus,
        incomingAccess: item.incomingAccess,
        recoveryStatus: item.recoveryStatus,
        notes: '',
        aiSuggested: true,
      }
  const accountId = existing ? existing.id : account!.id
  const known = new Set(data.accessEntries.filter((e) => e.accountId === accountId).map((e) => e.personOrRole.toLowerCase()))
  const entries = item.access
    .filter((a) => a.personOrRole && !looksLikeSecret(a.personOrRole) && !known.has(a.personOrRole.toLowerCase()))
    .map((a) => ({
      id: newId('access'),
      accountId,
      personOrRole: a.personOrRole,
      officerStatus: a.officerStatus,
      accessReviewed: false,
      decision: 'undecided' as const,
      aiSuggested: true,
    }))
  return { account, entries }
}

/** The non-AI explanation of a flag (demo mode, and when the AI is unavailable). */
export function explainWithoutAI(data: ClubData, accountId: string, flag: FlagKey): string {
  const a = data.accounts.find((x) => x.id === accountId)
  const info = FLAG_INFO[flag]
  return [`**${FLAG_LABELS[flag]}${a ? ` — ${a.serviceName}` : ''}**`, `Why it matters: ${info.why}`, 'What to do:', ...info.fix.map((f) => `- ${f}`)].join('\n')
}
