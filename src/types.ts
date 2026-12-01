// Core Genera data model. Note: there are deliberately NO fields for
// passwords, recovery codes, recovery emails/phones, or any other secret.

export const CATEGORIES = [
  'Email',
  'Storage/Files',
  'Social Media',
  'Website',
  'Finance/Payments',
  'Communication',
  'Other',
] as const
export type Category = (typeof CATEGORIES)[number]

export type OwnershipStatus = 'confirmed' | 'unclear' | 'former_officer'
export type IncomingAccess = 'confirmed' | 'unconfirmed'
export type RecoveryStatus = 'current' | 'former_officer' | 'unknown'

export interface Account {
  id: string
  serviceName: string
  category: Category
  purpose: string
  /** A person or a role, e.g. "President" or "Sam Okafor (President)". */
  responsibleOwner: string
  ownershipStatus: OwnershipStatus
  incomingAccess: IncomingAccess
  /** Who the account's recovery contact belongs to. We never store the contact itself. */
  recoveryStatus: RecoveryStatus
  notes: string
  /** Set when an officer approved a change suggested by the Genera agent. */
  aiSuggested?: boolean
}

export type OfficerStatus = 'current' | 'former'
export type AccessDecision = 'retain' | 'remove' | 'undecided'

export interface AccessEntry {
  id: string
  accountId: string
  personOrRole: string
  officerStatus: OfficerStatus
  accessReviewed: boolean
  decision: AccessDecision
  aiSuggested?: boolean
}

export const TASK_CATEGORIES = [
  'Account access & ownership',
  'Files & document transfer',
  'Recovery & admin continuity',
] as const
export type TaskCategory = (typeof TASK_CATEGORIES)[number]

export type Priority = 'high' | 'medium' | 'low'
export type TaskStatus = 'todo' | 'done'
export type TaskSource = 'auto' | 'manual'

export interface Task {
  /** Auto tasks: `${rule}:${accountId}:${accessEntryId}` so they stay stable when regenerated. */
  id: string
  title: string
  category: TaskCategory
  priority: Priority
  /** Empty string for tasks not tied to one account. */
  accountId: string
  status: TaskStatus
  assignee: string
  /** How a person confirmed this was done. Required to mark Done. */
  verificationNote: string
  /** YYYY-MM-DD, set when marked done. */
  completedDate: string
  source: TaskSource
  aiSuggested?: boolean
}

export interface ClubData {
  version: 1
  clubName: string
  accounts: Account[]
  accessEntries: AccessEntry[]
  tasks: Task[]
}

// ---- Plain-language labels ----

export const OWNERSHIP_LABELS: Record<OwnershipStatus, string> = {
  confirmed: 'Confirmed (current officer or club account)',
  unclear: 'Unclear / not sure',
  former_officer: 'A former officer',
}
export const INCOMING_LABELS: Record<IncomingAccess, string> = {
  confirmed: 'Confirmed – incoming leader has logged in',
  unconfirmed: 'Not confirmed yet',
}
export const RECOVERY_LABELS: Record<RecoveryStatus, string> = {
  current: 'A current officer or club address',
  former_officer: 'A former officer',
  unknown: "Don't know",
}
export const OFFICER_LABELS: Record<OfficerStatus, string> = {
  current: 'Current',
  former: 'Former',
}
export const DECISION_LABELS: Record<AccessDecision, string> = {
  retain: 'Keep access',
  remove: 'Remove access',
  undecided: 'Not decided',
}
export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}
