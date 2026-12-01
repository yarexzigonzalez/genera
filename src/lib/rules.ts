/**
 * Checklist rules. Pure functions: same input -> same output, no storage, no dates.
 * Auto task ids are `${rule}:${accountId}:${accessEntryId}` (with "-" for none),
 * so a task keeps its identity (and its progress) every time the checklist is regenerated.
 */
import type { AccessEntry, Account, Category, ClubData, Priority, Task, TaskCategory } from '../types.js'

export type RuleKey =
  | 'confirm-owner'
  | 'transfer-ownership'
  | 'confirm-incoming-access'
  | 'update-recovery'
  | 'remove-former-access'
  | 'confirm-removed'
  | 'review-access'
  | 'confirm-file-ownership'
  | 'two-step-holder'
  | 'move-personal-files'
  | 'restrict-sensitive-files'
  | 'record-checks'
  | 'handover-notes'

export function makeTaskId(rule: RuleKey, accountId = '', accessEntryId = ''): string {
  return [rule, accountId || '-', accessEntryId || '-'].join(':')
}

const OWNERSHIP: TaskCategory = 'Account access & ownership'
const FILES: TaskCategory = 'Files & document transfer'
const RECOVERY: TaskCategory = 'Recovery & admin continuity'

function autoTask(
  rule: RuleKey,
  title: string,
  category: TaskCategory,
  priority: Priority,
  accountId = '',
  accessEntryId = '',
): Task {
  return {
    id: makeTaskId(rule, accountId, accessEntryId),
    title,
    category,
    priority,
    accountId,
    status: 'todo',
    assignee: '',
    verificationNote: '',
    completedDate: '',
    source: 'auto',
  }
}

/** Account types where a lost 2-step verification device can lock the club out. */
const TWO_STEP_CATEGORIES: Category[] = ['Email', 'Social Media', 'Finance/Payments']

/** Builds the full list of auto tasks implied by the current accounts and access entries. */
export function generateTasks(accounts: Account[], entries: AccessEntry[]): Task[] {
  const tasks: Task[] = []
  for (const a of accounts) {
    const s = a.serviceName
    if (a.ownershipStatus === 'unclear') {
      tasks.push(autoTask('confirm-owner', `Confirm who owns ${s}`, OWNERSHIP, 'high', a.id))
    }
    if (a.ownershipStatus === 'former_officer') {
      tasks.push(autoTask('transfer-ownership', `Transfer ownership of ${s} to a current officer`, OWNERSHIP, 'high', a.id))
    }
    if (a.incomingAccess === 'unconfirmed') {
      tasks.push(autoTask('confirm-incoming-access', `Confirm incoming leader can log in to ${s}`, OWNERSHIP, 'medium', a.id))
    }
    if (a.recoveryStatus === 'former_officer' || a.recoveryStatus === 'unknown') {
      tasks.push(autoTask('update-recovery', `Update recovery contact for ${s}`, RECOVERY, 'high', a.id))
    }
    if (TWO_STEP_CATEGORIES.includes(a.category)) {
      tasks.push(autoTask('two-step-holder', `Confirm who holds 2-step verification for ${s}`, RECOVERY, 'high', a.id))
    }
    for (const e of entries) {
      if (e.accountId !== a.id) continue
      const p = e.personOrRole
      if (e.officerStatus === 'former' && e.decision === 'remove') {
        // Deciding to remove isn't the same as removing: someone has to confirm it happened.
        tasks.push(autoTask('confirm-removed', `Confirm ${p} was removed from ${s}`, OWNERSHIP, 'high', a.id, e.id))
      } else if (e.officerStatus === 'former') {
        tasks.push(autoTask('remove-former-access', `Review and remove ${p}'s access to ${s}`, OWNERSHIP, 'high', a.id, e.id))
      } else if (!e.accessReviewed) {
        // Former officers are already covered by one of the tasks above, so no separate review task.
        tasks.push(autoTask('review-access', `Review ${p}'s access to ${s}`, OWNERSHIP, 'medium', a.id, e.id))
      }
    }
    if (a.category === 'Storage/Files') {
      tasks.push(
        autoTask('confirm-file-ownership', `Confirm shared files/folders for ${s} are owned by a club account`, FILES, 'medium', a.id),
        autoTask('move-personal-files', "Move club files out of graduating officers' personal/school accounts", FILES, 'high', a.id),
        autoTask(
          'restrict-sensitive-files',
          'Mark sensitive files (e.g. past applicant notes) and limit who can see them',
          FILES,
          'medium',
          a.id,
        ),
      )
    }
  }
  tasks.push(autoTask('record-checks', 'Record who checked each task and when', RECOVERY, 'low'))
  tasks.push(autoTask('handover-notes', 'Collect handover notes from outgoing officers', FILES, 'low'))
  return tasks
}

/**
 * Merges freshly generated auto tasks into the existing list.
 * - Existing tasks keep their status, assignee, verification note, and completed date.
 * - Auto tasks whose issue is gone are dropped ONLY if still to-do (completed work stays on record).
 * - Manual tasks are always kept.
 */
export function mergeTasks(existing: Task[], generated: Task[]): Task[] {
  const byId = new Map(existing.map((t) => [t.id, t]))
  const generatedIds = new Set(generated.map((t) => t.id))
  const merged = generated.map((g) => {
    const old = byId.get(g.id)
    return old
      ? { ...g, status: old.status, assignee: old.assignee, verificationNote: old.verificationNote, completedDate: old.completedDate }
      : g
  })
  const kept = existing.filter((t) => !generatedIds.has(t.id) && (t.source === 'manual' || t.status === 'done'))
  return [...merged, ...kept]
}

export function syncTasks(data: ClubData): ClubData {
  return { ...data, tasks: mergeTasks(data.tasks, generateTasks(data.accounts, data.accessEntries)) }
}
