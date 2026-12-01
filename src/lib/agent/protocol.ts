/** Types shared by the /api/agent function and the browser. */
import type { AccessDecision, Category, IncomingAccess, OfficerStatus, OwnershipStatus, Priority, RecoveryStatus, TaskCategory } from '../../types.js'
import type { FlagKey } from '../flags.js'

export type AgentMode = 'ask' | 'explain' | 'intake'

export interface AgentHistoryItem {
  role: 'user' | 'assistant'
  content: string
}

export interface AgentRequest {
  clubId: string
  mode: AgentMode
  message?: string
  accountId?: string
  flag?: FlagKey
  notes?: string
  history?: AgentHistoryItem[]
}

export interface TaskProposal {
  kind: 'task'
  id: string
  title: string
  category: TaskCategory
  priority: Priority
  accountId: string
  reason: string
}

export interface AccessProposal {
  kind: 'access'
  id: string
  accessEntryId: string
  accountId: string
  changes: Partial<{ decision: AccessDecision; officerStatus: OfficerStatus; accessReviewed: boolean }>
  summary: string
  reason: string
}

export interface AccountProposal {
  kind: 'account'
  id: string
  accountId: string
  changes: Partial<{ responsibleOwner: string; ownershipStatus: OwnershipStatus; incomingAccess: IncomingAccess; recoveryStatus: RecoveryStatus }>
  summary: string
  reason: string
}

export type Proposal = TaskProposal | AccessProposal | AccountProposal

export interface IntakeItem {
  serviceName: string
  category: Category
  purpose: string
  responsibleOwner: string
  ownershipStatus: OwnershipStatus
  incomingAccess: IncomingAccess
  recoveryStatus: RecoveryStatus
  access: Array<{ personOrRole: string; officerStatus: OfficerStatus }>
  /** Set when this looks like an account the club already has. */
  match?: { accountId: string; serviceName: string }
}

export type AgentEvent =
  | { type: 'step'; icon: string; text: string }
  | { type: 'warning'; text: string }
  | { type: 'navigate'; route: string; highlight?: string; label: string }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'intake'; items: IntakeItem[]; removed: number }
  | { type: 'answer'; text: string; ai: boolean }
  | { type: 'error'; text: string }
  | { type: 'done' }

export const LIMITS = {
  message: 800,
  notes: 6000,
  historyItems: 4,
  historyChars: 600,
} as const
