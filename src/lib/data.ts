import {
  CATEGORIES,
  TASK_CATEGORIES,
  type AccessEntry,
  type Account,
  type ClubData,
  type Task,
} from '../types.js'

export function emptyData(): ClubData {
  return { version: 1, clubName: '', accounts: [], accessEntries: [], tasks: [] }
}

export function newId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${rand}`
}

/** Today's date in the user's local time as YYYY-MM-DD. */
export function today(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// ---- Validation / sanitising (used when loading saved data and importing JSON) ----
// Only known fields are copied, so anything extra in an imported file
// (including any secret someone pasted in) is dropped, not stored.

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
}

/** Only present when true, so older data and exports stay unchanged. */
const aiFlag = (v: Obj): { aiSuggested?: true } => (v.aiSuggested === true ? { aiSuggested: true } : {})

function sanitizeAccount(v: Obj): Account | null {
  const id = str(v.id)
  const serviceName = str(v.serviceName).trim()
  if (!id || !serviceName) return null
  return {
    id,
    serviceName,
    category: oneOf(v.category, CATEGORIES, 'Other'),
    purpose: str(v.purpose),
    responsibleOwner: str(v.responsibleOwner),
    ownershipStatus: oneOf(v.ownershipStatus, ['confirmed', 'unclear', 'former_officer'] as const, 'unclear'),
    incomingAccess: oneOf(v.incomingAccess, ['confirmed', 'unconfirmed'] as const, 'unconfirmed'),
    recoveryStatus: oneOf(v.recoveryStatus, ['current', 'former_officer', 'unknown'] as const, 'unknown'),
    notes: str(v.notes),
    ...aiFlag(v),
  }
}

function sanitizeAccess(v: Obj, accountIds: Set<string>): AccessEntry | null {
  const id = str(v.id)
  const accountId = str(v.accountId)
  const personOrRole = str(v.personOrRole).trim()
  if (!id || !personOrRole || !accountIds.has(accountId)) return null
  return {
    id,
    accountId,
    personOrRole,
    officerStatus: oneOf(v.officerStatus, ['current', 'former'] as const, 'current'),
    accessReviewed: v.accessReviewed === true,
    decision: oneOf(v.decision, ['retain', 'remove', 'undecided'] as const, 'undecided'),
    ...aiFlag(v),
  }
}

function sanitizeTask(v: Obj): Task | null {
  const id = str(v.id)
  const title = str(v.title).trim()
  if (!id || !title) return null
  const status = oneOf(v.status, ['todo', 'done'] as const, 'todo')
  const verificationNote = str(v.verificationNote)
  return {
    id,
    title,
    category: oneOf(v.category, TASK_CATEGORIES, 'Account access & ownership'),
    priority: oneOf(v.priority, ['high', 'medium', 'low'] as const, 'medium'),
    accountId: str(v.accountId),
    // A task cannot be "done" without a person's verification note.
    status: status === 'done' && verificationNote.trim() ? 'done' : 'todo',
    assignee: str(v.assignee),
    verificationNote,
    completedDate: str(v.completedDate),
    source: oneOf(v.source, ['auto', 'manual'] as const, 'manual'),
    ...aiFlag(v),
  }
}

function dedupe<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
}

export type ParseResult = { ok: true; data: ClubData } | { ok: false; error: string }

export function sanitizeClubData(raw: unknown): ParseResult {
  if (!isObj(raw)) return { ok: false, error: 'This file is not a Genera export.' }
  if (!Array.isArray(raw.accounts) || !Array.isArray(raw.accessEntries) || !Array.isArray(raw.tasks)) {
    return { ok: false, error: 'This file is missing accounts, access entries, or tasks.' }
  }
  const accounts = dedupe(raw.accounts.filter(isObj).map(sanitizeAccount).filter((a): a is Account => !!a))
  const ids = new Set(accounts.map((a) => a.id))
  const accessEntries = dedupe(
    raw.accessEntries.filter(isObj).map((e) => sanitizeAccess(e, ids)).filter((e): e is AccessEntry => !!e),
  )
  const tasks = dedupe(raw.tasks.filter(isObj).map(sanitizeTask).filter((t): t is Task => !!t))
  return { ok: true, data: { version: 1, clubName: str(raw.clubName), accounts, accessEntries, tasks } }
}

export function parseImport(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: "That file isn't valid JSON." }
  }
  return sanitizeClubData(raw)
}

/**
 * Rough check for text that looks like someone pasted a password or code.
 * Genera refuses to save such text. It's a guardrail, not a guarantee.
 */
const SECRET_PATTERN =
  /\b(password|passwd|pwd|passcode|pin|recovery code|backup codes?|2fa code|verification code|security answer)\s*(is|[:=])/i

export function looksLikeSecret(text: string): boolean {
  return SECRET_PATTERN.test(text)
}

export const SECRET_WARNING =
  'This looks like it might contain a password or code. Genera never stores passwords or recovery codes — please remove it.'

export function exportJson(data: ClubData): string {
  return JSON.stringify(data, null, 2)
}
