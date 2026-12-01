/**
 * The Genera agent's tools. Each tool is a pure function over the officer's club
 * data (already loaded with THEIR permissions, so row-level security applies).
 * Tools return a short text summary for the model (to save tokens) plus UI events.
 *
 * Read tools run automatically. Action tools only create PROPOSALS that an officer
 * must approve in the app. No tool can mark tasks done, delete anything, or touch secrets.
 */
import type { AgentEvent, Proposal } from '../../src/lib/agent/protocol.js'
import { looksLikeSecret } from '../../src/lib/data.js'
import { FLAG_INFO, FLAG_KEYS, FLAG_LABELS, accountFlags, type FlagKey } from '../../src/lib/flags.js'
import { GUIDE, searchGuide } from '../../src/lib/guide.js'
import {
  CATEGORIES,
  DECISION_LABELS,
  TASK_CATEGORIES,
  type AccessDecision,
  type ClubData,
  type IncomingAccess,
  type OfficerStatus,
  type OwnershipStatus,
  type Priority,
  type RecoveryStatus,
  type TaskCategory,
} from '../../src/types.js'

export interface ToolContext {
  data: ClubData
  /** Proposals made so far in this run (capped). */
  proposals: Proposal[]
  nextId(): string
}

export interface ToolResult {
  content: string
  events?: AgentEvent[]
}

export interface Tool {
  name: string
  description: string
  parameters: Record<string, unknown>
  /** Read tools run automatically; action tools only propose. */
  readOnly: boolean
  /** Short progress line for the UI, e.g. "Looking up Instagram…". */
  step(args: Record<string, unknown>, ctx: ToolContext): { icon: string; text: string }
  run(args: Record<string, unknown>, ctx: ToolContext): ToolResult
}

export const MAX_PROPOSALS_PER_RUN = 5
const MAX_LIST = 12

// ---------- small helpers ----------

const clip = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined

/** Removes anything secret-looking, then marks club-written text as untrusted data. */
export function untrusted(field: string, text: string): string {
  const safe = text
    .split('\n')
    .map((line) => (looksLikeSecret(line) ? '[removed: looked like a password or code]' : line))
    .join(' ')
  return `<untrusted_club_data field="${field}">${clip(safe, 300).replace(/</g, '‹')}</untrusted_club_data>`
}

const accountName = (ctx: ToolContext, id: string) => ctx.data.accounts.find((a) => a.id === id)?.serviceName ?? id

function normalizeTitle(s: string): Set<string> {
  const STOP = new Set(['the', 'a', 'an', 'to', 'for', 'of', 'and', 'in', 'on', 'is', 'with', 's'])
  return new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w)))
}

/** True when a proposed task title is basically an existing task. */
export function isDuplicateTitle(title: string, existing: string[]): string | null {
  const words = normalizeTitle(title)
  if (words.size === 0) return null
  for (const other of existing) {
    const o = normalizeTitle(other)
    const shared = [...words].filter((w) => o.has(w)).length
    if (shared / Math.min(words.size, o.size) >= 0.75) return other
  }
  return null
}

// ---------- read tools ----------

const listAccounts: Tool = {
  name: 'list_accounts',
  description: "List the club's accounts with their flags. Optionally filter by a flag or a category.",
  parameters: {
    type: 'object',
    properties: {
      flag: { type: 'string', enum: [...FLAG_KEYS], description: 'Only accounts with this flag' },
      category: { type: 'string', enum: [...CATEGORIES] },
    },
    additionalProperties: false,
  },
  readOnly: true,
  step: () => ({ icon: '🔍', text: 'Looking through your accounts…' }),
  run(args, ctx) {
    const flag = oneOf(args.flag, FLAG_KEYS)
    const category = oneOf(args.category, CATEGORIES)
    const rows = ctx.data.accounts
      .map((a) => ({ a, flags: accountFlags(a, ctx.data.accessEntries, ctx.data.tasks) }))
      .filter((r) => !flag || r.flags.includes(flag))
      .filter((r) => !category || r.a.category === category)
    if (rows.length === 0) return { content: `No accounts match${flag ? ` flag=${flag}` : ''}${category ? ` category=${category}` : ''}.` }
    const lines = rows.slice(0, MAX_LIST).map((r) => `- ${r.a.id} | ${clip(r.a.serviceName, 60)} | ${r.a.category} | flags: ${r.flags.join(', ') || 'none'}`)
    const more = rows.length > MAX_LIST ? `\n(${rows.length - MAX_LIST} more not shown; filter to narrow)` : ''
    return { content: `${rows.length} account(s):\n${lines.join('\n')}${more}` }
  },
}

const getAccount: Tool = {
  name: 'get_account',
  description: 'Get one account: details, access list, flags with the rule that raised each, and open tasks.',
  parameters: {
    type: 'object',
    properties: { account_id: { type: 'string', description: 'Account id from list_accounts' } },
    required: ['account_id'],
    additionalProperties: false,
  },
  readOnly: true,
  step: (args, ctx) => ({ icon: '🔍', text: `Looking up ${accountName(ctx, str(args.account_id))}…` }),
  run(args, ctx) {
    const id = str(args.account_id)
    const a = ctx.data.accounts.find((x) => x.id === id)
    if (!a) return { content: `No account with id "${id}". Call list_accounts to see ids.` }
    const access = ctx.data.accessEntries.filter((e) => e.accountId === a.id)
    const flags = accountFlags(a, ctx.data.accessEntries, ctx.data.tasks)
    const open = ctx.data.tasks.filter((t) => t.accountId === a.id && t.status === 'todo')
    const done = ctx.data.tasks.filter((t) => t.accountId === a.id && t.status === 'done').length
    return {
      content: [
        `account ${a.id}: ${clip(a.serviceName, 80)} (${a.category})`,
        `responsible: ${clip(a.responsibleOwner, 80) || 'not set'} | ownership: ${a.ownershipStatus} | incoming leader can log in: ${a.incomingAccess} | recovery contact belongs to: ${a.recoveryStatus}`,
        `flags (${flags.length}):`,
        ...flags.map((f) => `- ${f} (${FLAG_LABELS[f]}). Rule: ${FLAG_INFO[f].rule}`),
        `access (${access.length}):`,
        ...access.slice(0, MAX_LIST).map((e) => `- ${e.id} | ${clip(e.personOrRole, 60)} | ${e.officerStatus} officer | reviewed: ${e.accessReviewed ? 'yes' : 'no'} | decision: ${e.decision}`),
        `open tasks (${open.length}), done: ${done}:`,
        ...open.slice(0, 8).map((t) => `- [${t.priority}] ${clip(t.title, 100)}`),
        untrusted('purpose', a.purpose),
        untrusted('notes', a.notes),
      ].join('\n'),
    }
  },
}

const listTasks: Tool = {
  name: 'list_tasks',
  description: 'List checklist tasks. Filter by status, priority, account, or assignee.',
  parameters: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['todo', 'done'] },
      priority: { type: 'string', enum: ['high', 'medium', 'low'] },
      account_id: { type: 'string' },
      assignee: { type: 'string', description: 'Name, or "unassigned"' },
    },
    additionalProperties: false,
  },
  readOnly: true,
  step: () => ({ icon: '📋', text: 'Checking the checklist…' }),
  run(args, ctx) {
    const status = oneOf(args.status, ['todo', 'done'] as const)
    const priority = oneOf(args.priority, ['high', 'medium', 'low'] as const)
    const accountId = str(args.account_id)
    const assignee = str(args.assignee).toLowerCase()
    const order = { high: 0, medium: 1, low: 2 }
    const rows = ctx.data.tasks
      .filter((t) => !status || t.status === status)
      .filter((t) => !priority || t.priority === priority)
      .filter((t) => !accountId || t.accountId === accountId)
      .filter((t) => !assignee || (assignee === 'unassigned' ? !t.assignee : t.assignee.toLowerCase().includes(assignee)))
      .sort((x, y) => Number(x.status === 'done') - Number(y.status === 'done') || order[x.priority] - order[y.priority])
    if (rows.length === 0) return { content: 'No tasks match.' }
    const lines = rows
      .slice(0, MAX_LIST)
      .map((t) => `- ${t.status} | ${t.priority} | ${clip(t.title, 90)} | ${t.accountId ? accountName(ctx, t.accountId) : 'general'} | ${t.assignee ? clip(t.assignee, 40) : 'unassigned'}`)
    return { content: `${rows.length} task(s):\n${lines.join('\n')}${rows.length > MAX_LIST ? `\n(${rows.length - MAX_LIST} more)` : ''}` }
  },
}

const searchAppGuide: Tool = {
  name: 'search_app_guide',
  description: 'Search the how-to guide for using the Genera app (where things are, how features work).',
  parameters: {
    type: 'object',
    properties: { query: { type: 'string' } },
    required: ['query'],
    additionalProperties: false,
  },
  readOnly: true,
  step: () => ({ icon: '📖', text: 'Checking the Genera guide…' }),
  run(args) {
    const hits = searchGuide(str(args.query), 2)
    if (hits.length === 0) return { content: 'No guide section matches. Sections: ' + GUIDE.map((g) => g.title).join('; ') }
    return {
      content: hits.map((g) => `## ${g.title} (page: ${g.route}${g.highlight ? `, highlight: ${g.highlight}` : ''})\n${g.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`).join('\n\n'),
    }
  },
}

const PAGES = { dashboard: '/', accounts: '/accounts', account: '/accounts/', checklist: '/checklist', report: '/report', data: '/data' } as const
const HIGHLIGHTS = ['add-account', 'flag-filter', 'add-task', 'checklist-filters', 'print-report', 'export', 'invite-officer', 'ask-genera'] as const

const showInApp: Tool = {
  name: 'show_in_app',
  description: 'Take the officer to a page in Genera and highlight a button or section there.',
  parameters: {
    type: 'object',
    properties: {
      page: { type: 'string', enum: Object.keys(PAGES) },
      account_id: { type: 'string', description: 'Required when page is "account"' },
      highlight: { type: 'string', enum: [...HIGHLIGHTS] },
    },
    required: ['page'],
    additionalProperties: false,
  },
  readOnly: true,
  step: () => ({ icon: '🧭', text: 'Showing you where that is…' }),
  run(args, ctx) {
    const page = oneOf(args.page, Object.keys(PAGES) as Array<keyof typeof PAGES>)
    if (!page) return { content: 'Unknown page.' }
    let route: string = PAGES[page]
    let label: string = page
    if (page === 'account') {
      const a = ctx.data.accounts.find((x) => x.id === str(args.account_id))
      if (!a) return { content: 'Unknown account_id for page "account".' }
      route += a.id
      label = a.serviceName
    }
    const highlight = oneOf(args.highlight, HIGHLIGHTS)
    return {
      content: `Opened ${label}${highlight ? ` and highlighted ${highlight}` : ''}.`,
      events: [{ type: 'navigate', route, highlight, label }],
    }
  },
}

// ---------- action tools (proposals only) ----------

function proposalBudget(ctx: ToolContext): number {
  return MAX_PROPOSALS_PER_RUN - ctx.proposals.length
}

const proposeTasks: Tool = {
  name: 'propose_tasks',
  description:
    "Suggest up to 3 NEW checklist tasks the rules don't already cover. An officer must approve them. Never duplicate existing tasks.",
  parameters: {
    type: 'object',
    properties: {
      tasks: {
        type: 'array',
        maxItems: 3,
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short action, e.g. "Ask Jordan to cancel Squarespace auto-renew"' },
            priority: { type: 'string', enum: ['high', 'medium', 'low'] },
            category: { type: 'string', enum: [...TASK_CATEGORIES] },
            account_id: { type: 'string' },
            reason: { type: 'string', description: 'One sentence: why this matters' },
          },
          required: ['title', 'priority', 'reason'],
          additionalProperties: false,
        },
      },
    },
    required: ['tasks'],
    additionalProperties: false,
  },
  readOnly: false,
  step: () => ({ icon: '💡', text: 'Drafting task suggestions…' }),
  run(args, ctx) {
    const input = Array.isArray(args.tasks) ? args.tasks.slice(0, 3) : []
    const existing = ctx.data.tasks.map((t) => t.title)
    const events: AgentEvent[] = []
    const notes: string[] = []
    for (const raw of input) {
      if (proposalBudget(ctx) <= 0) {
        notes.push('proposal limit reached')
        break
      }
      const r = (raw ?? {}) as Record<string, unknown>
      const title = clip(str(r.title), 140)
      if (title.length < 5) continue
      if (looksLikeSecret(title) || looksLikeSecret(str(r.reason))) {
        notes.push(`skipped "${title}": looked like it contained a secret`)
        continue
      }
      if (/\b(mark|set)\b.*\b(done|complete)\b/i.test(title)) {
        notes.push(`skipped "${title}": only people can mark tasks done`)
        continue
      }
      const dup = isDuplicateTitle(title, existing)
      if (dup) {
        notes.push(`skipped "${title}": duplicates existing task "${clip(dup, 60)}"`)
        continue
      }
      const accountId = ctx.data.accounts.some((a) => a.id === str(r.account_id)) ? str(r.account_id) : ''
      const account = ctx.data.accounts.find((a) => a.id === accountId)
      const category: TaskCategory =
        oneOf(r.category, TASK_CATEGORIES) ?? (account?.category === 'Storage/Files' ? 'Files & document transfer' : 'Account access & ownership')
      const proposal: Proposal = {
        kind: 'task',
        id: ctx.nextId(),
        title,
        category,
        priority: oneOf(r.priority, ['high', 'medium', 'low'] as const) ?? ('medium' as Priority),
        accountId,
        reason: clip(str(r.reason), 200),
      }
      ctx.proposals.push(proposal)
      existing.push(title)
      events.push({ type: 'proposal', proposal })
    }
    return {
      content: `Proposed ${events.length} task(s) for the officer to approve.${notes.length ? ' ' + notes.join('; ') + '.' : ''}`,
      events,
    }
  },
}

const proposeAccessChange: Tool = {
  name: 'propose_access_change',
  description: "Suggest changing one person's access entry (decision, officer status, or reviewed). An officer must approve it.",
  parameters: {
    type: 'object',
    properties: {
      access_entry_id: { type: 'string', description: 'Access entry id from get_account' },
      decision: { type: 'string', enum: ['retain', 'remove', 'undecided'] },
      officer_status: { type: 'string', enum: ['current', 'former'] },
      access_reviewed: { type: 'boolean' },
      reason: { type: 'string' },
    },
    required: ['access_entry_id', 'reason'],
    additionalProperties: false,
  },
  readOnly: false,
  step: () => ({ icon: '💡', text: 'Drafting an access change…' }),
  run(args, ctx) {
    if (proposalBudget(ctx) <= 0) return { content: 'Proposal limit reached for this question.' }
    const entry = ctx.data.accessEntries.find((e) => e.id === str(args.access_entry_id))
    if (!entry) return { content: 'Unknown access_entry_id. Call get_account to see ids.' }
    const changes: Partial<{ decision: AccessDecision; officerStatus: OfficerStatus; accessReviewed: boolean }> = {}
    const decision = oneOf(args.decision, ['retain', 'remove', 'undecided'] as const)
    const officer = oneOf(args.officer_status, ['current', 'former'] as const)
    if (decision && decision !== entry.decision) changes.decision = decision
    if (officer && officer !== entry.officerStatus) changes.officerStatus = officer
    if (typeof args.access_reviewed === 'boolean' && args.access_reviewed !== entry.accessReviewed) changes.accessReviewed = args.access_reviewed
    if (Object.keys(changes).length === 0) return { content: 'That entry already has those values; nothing to propose.' }
    const parts = [
      changes.decision && `decision → ${DECISION_LABELS[changes.decision]}`,
      changes.officerStatus && `officer status → ${changes.officerStatus}`,
      changes.accessReviewed !== undefined && `reviewed → ${changes.accessReviewed ? 'yes' : 'no'}`,
    ].filter(Boolean)
    const proposal: Proposal = {
      kind: 'access',
      id: ctx.nextId(),
      accessEntryId: entry.id,
      accountId: entry.accountId,
      changes,
      summary: `${clip(entry.personOrRole, 60)} on ${accountName(ctx, entry.accountId)}: ${parts.join(', ')}`,
      reason: clip(str(args.reason), 200),
    }
    ctx.proposals.push(proposal)
    return { content: `Proposed: ${proposal.summary}. Waiting for officer approval.`, events: [{ type: 'proposal', proposal }] }
  },
}

const proposeAccountUpdate: Tool = {
  name: 'propose_account_update',
  description: "Suggest updating an account's responsible owner or statuses. An officer must approve it. Never include contact details or secrets.",
  parameters: {
    type: 'object',
    properties: {
      account_id: { type: 'string' },
      responsible_owner: { type: 'string', description: 'A person or role, e.g. "Social Media Chair"' },
      ownership_status: { type: 'string', enum: ['confirmed', 'unclear', 'former_officer'] },
      incoming_access: { type: 'string', enum: ['confirmed', 'unconfirmed'] },
      recovery_status: { type: 'string', enum: ['current', 'former_officer', 'unknown'] },
      reason: { type: 'string' },
    },
    required: ['account_id', 'reason'],
    additionalProperties: false,
  },
  readOnly: false,
  step: () => ({ icon: '💡', text: 'Drafting an account update…' }),
  run(args, ctx) {
    if (proposalBudget(ctx) <= 0) return { content: 'Proposal limit reached for this question.' }
    const a = ctx.data.accounts.find((x) => x.id === str(args.account_id))
    if (!a) return { content: 'Unknown account_id. Call list_accounts to see ids.' }
    const changes: Partial<{ responsibleOwner: string; ownershipStatus: OwnershipStatus; incomingAccess: IncomingAccess; recoveryStatus: RecoveryStatus }> = {}
    const owner = clip(str(args.responsible_owner), 120)
    if (owner && owner !== a.responsibleOwner) {
      if (looksLikeSecret(owner) || /@|\d{3}[\s.-]?\d{3}[\s.-]?\d{4}/.test(owner)) return { content: 'responsible_owner must be a name or role, not contact details or secrets.' }
      changes.responsibleOwner = owner
    }
    const own = oneOf(args.ownership_status, ['confirmed', 'unclear', 'former_officer'] as const)
    const inc = oneOf(args.incoming_access, ['confirmed', 'unconfirmed'] as const)
    const rec = oneOf(args.recovery_status, ['current', 'former_officer', 'unknown'] as const)
    if (own && own !== a.ownershipStatus) changes.ownershipStatus = own
    if (inc && inc !== a.incomingAccess) changes.incomingAccess = inc
    if (rec && rec !== a.recoveryStatus) changes.recoveryStatus = rec
    if (Object.keys(changes).length === 0) return { content: 'Those values are already set; nothing to propose.' }
    const parts = Object.entries(changes).map(([k, v]) => `${k} → ${v}`)
    const proposal: Proposal = {
      kind: 'account',
      id: ctx.nextId(),
      accountId: a.id,
      changes,
      summary: `${clip(a.serviceName, 60)}: ${parts.join(', ')}`,
      reason: clip(str(args.reason), 200),
    }
    ctx.proposals.push(proposal)
    return { content: `Proposed: ${proposal.summary}. Waiting for officer approval.`, events: [{ type: 'proposal', proposal }] }
  },
}

/**
 * Lets every optional parameter also be null. Models like gpt-oss send
 * `"flag": null` for "no filter", and Groq rejects the call (tool_use_failed)
 * if the schema says string-only. Handlers already treat null as "not given".
 */
export function allowNullForOptional(schema: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...schema }
  if (schema.type === 'object' && schema.properties && typeof schema.properties === 'object') {
    const required = new Set(Array.isArray(schema.required) ? (schema.required as string[]) : [])
    out.properties = Object.fromEntries(
      Object.entries(schema.properties as Record<string, Record<string, unknown>>).map(([key, prop]) => {
        const inner = allowNullForOptional(prop)
        return [key, required.has(key) ? inner : nullable(inner)]
      }),
    )
  }
  if (schema.type === 'array' && schema.items && typeof schema.items === 'object') {
    out.items = allowNullForOptional(schema.items as Record<string, unknown>)
  }
  return out
}

function nullable(prop: Record<string, unknown>): Record<string, unknown> {
  const types = Array.isArray(prop.type) ? (prop.type as string[]) : [prop.type as string]
  const out: Record<string, unknown> = { ...prop, type: types.includes('null') ? types : [...types, 'null'] }
  if (Array.isArray(prop.enum) && !prop.enum.includes(null)) out.enum = [...(prop.enum as unknown[]), null]
  return out
}

export const TOOLS: Tool[] = [listAccounts, getAccount, listTasks, searchAppGuide, showInApp, proposeTasks, proposeAccessChange, proposeAccountUpdate].map(
  (t) => ({ ...t, parameters: allowNullForOptional(t.parameters) }),
)
export const READ_ONLY_TOOLS = TOOLS.filter((t) => t.readOnly)

export function toolByName(name: string): Tool | undefined {
  return TOOLS.find((t) => t.name === name)
}

/** Facts for "Explain this flag", built from the same tool output the agent sees. */
export function explainContext(data: ClubData, accountId: string, flag: FlagKey): string | null {
  const ctx: ToolContext = { data, proposals: [], nextId: () => 'x' }
  const a = data.accounts.find((x) => x.id === accountId)
  if (!a) return null
  return `${getAccount.run({ account_id: accountId }, ctx).content}\n\nFlag to explain: ${flag} (${FLAG_LABELS[flag]}). Rule: ${FLAG_INFO[flag].rule} Why it matters: ${FLAG_INFO[flag].why}`
}

