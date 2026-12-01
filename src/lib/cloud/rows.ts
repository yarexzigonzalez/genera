/**
 * Pure conversion between Genera's data model and Supabase table rows,
 * plus a diff so the app only writes what actually changed.
 * No Supabase import here, so it runs in the browser, on the server, and in tests.
 */
import type { AccessEntry, Account, ClubData, Task } from '../../types.js'
import { sanitizeClubData } from '../data.js'

export interface AccountRow {
  club_id: string
  id: string
  service_name: string
  category: string
  purpose: string
  responsible_owner: string
  ownership_status: string
  incoming_access: string
  recovery_status: string
  notes: string
  ai_suggested: boolean
}

export interface AccessRow {
  club_id: string
  id: string
  account_id: string
  person_or_role: string
  officer_status: string
  access_reviewed: boolean
  decision: string
  ai_suggested: boolean
}

export interface TaskRow {
  club_id: string
  id: string
  title: string
  category: string
  priority: string
  account_id: string
  status: string
  assignee: string
  verification_note: string
  completed_date: string
  source: string
  ai_suggested: boolean
}

export const accountToRow = (clubId: string, a: Account): AccountRow => ({
  club_id: clubId,
  id: a.id,
  service_name: a.serviceName,
  category: a.category,
  purpose: a.purpose,
  responsible_owner: a.responsibleOwner,
  ownership_status: a.ownershipStatus,
  incoming_access: a.incomingAccess,
  recovery_status: a.recoveryStatus,
  notes: a.notes,
  ai_suggested: a.aiSuggested === true,
})

export const accessToRow = (clubId: string, e: AccessEntry): AccessRow => ({
  club_id: clubId,
  id: e.id,
  account_id: e.accountId,
  person_or_role: e.personOrRole,
  officer_status: e.officerStatus,
  access_reviewed: e.accessReviewed,
  decision: e.decision,
  ai_suggested: e.aiSuggested === true,
})

export const taskToRow = (clubId: string, t: Task): TaskRow => ({
  club_id: clubId,
  id: t.id,
  title: t.title,
  category: t.category,
  priority: t.priority,
  account_id: t.accountId,
  status: t.status,
  assignee: t.assignee,
  verification_note: t.verificationNote,
  completed_date: t.completedDate,
  source: t.source,
  ai_suggested: t.aiSuggested === true,
})

/** Builds ClubData from rows, running the same validation as imports. */
export function rowsToClubData(clubName: string, accounts: AccountRow[], access: AccessRow[], tasks: TaskRow[]): ClubData {
  const res = sanitizeClubData({
    clubName,
    accounts: accounts.map((r) => ({
      id: r.id,
      serviceName: r.service_name,
      category: r.category,
      purpose: r.purpose,
      responsibleOwner: r.responsible_owner,
      ownershipStatus: r.ownership_status,
      incomingAccess: r.incoming_access,
      recoveryStatus: r.recovery_status,
      notes: r.notes,
      aiSuggested: r.ai_suggested,
    })),
    accessEntries: access.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      personOrRole: r.person_or_role,
      officerStatus: r.officer_status,
      accessReviewed: r.access_reviewed,
      decision: r.decision,
      aiSuggested: r.ai_suggested,
    })),
    tasks: tasks.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      priority: r.priority,
      accountId: r.account_id,
      status: r.status,
      assignee: r.assignee,
      verificationNote: r.verification_note,
      completedDate: r.completed_date,
      source: r.source,
      aiSuggested: r.ai_suggested,
    })),
  })
  if (!res.ok) throw new Error(res.error)
  return res.data
}

export interface ClubDiff {
  clubName?: string
  upsert: { accounts: Account[]; accessEntries: AccessEntry[]; tasks: Task[] }
  remove: { accounts: string[]; accessEntries: string[]; tasks: string[] }
}

function changed<T extends { id: string }>(prev: T[], next: T[]): { upsert: T[]; remove: string[] } {
  const before = new Map(prev.map((x) => [x.id, JSON.stringify(x)]))
  const nextIds = new Set(next.map((x) => x.id))
  return {
    upsert: next.filter((x) => before.get(x.id) !== JSON.stringify(x)),
    remove: prev.filter((x) => !nextIds.has(x.id)).map((x) => x.id),
  }
}

/** What has to be written to the database to go from `prev` to `next`. */
export function diffClubData(prev: ClubData, next: ClubData): ClubDiff {
  const a = changed(prev.accounts, next.accounts)
  const e = changed(prev.accessEntries, next.accessEntries)
  const t = changed(prev.tasks, next.tasks)
  return {
    ...(prev.clubName !== next.clubName ? { clubName: next.clubName } : {}),
    upsert: { accounts: a.upsert, accessEntries: e.upsert, tasks: t.upsert },
    remove: { accounts: a.remove, accessEntries: e.remove, tasks: t.remove },
  }
}

export function isEmptyDiff(d: ClubDiff): boolean {
  return (
    d.clubName === undefined &&
    Object.values(d.upsert).every((list) => list.length === 0) &&
    Object.values(d.remove).every((list) => list.length === 0)
  )
}
