import { describe, expect, it } from 'vitest'
import type { AccessEntry, Account, Task } from '../types.js'
import { generateTasks, makeTaskId, mergeTasks, syncTasks } from './rules.js'
import { buildSampleData } from '../data/sampleClub.js'

const acct = (o: Partial<Account> = {}): Account => ({
  id: 'ig',
  serviceName: 'Instagram',
  category: 'Other',
  purpose: '',
  responsibleOwner: 'President',
  ownershipStatus: 'confirmed',
  incomingAccess: 'confirmed',
  recoveryStatus: 'current',
  notes: '',
  ...o,
})
const entry = (o: Partial<AccessEntry> = {}): AccessEntry => ({
  id: 'e1',
  accountId: 'ig',
  personOrRole: 'Leo',
  officerStatus: 'current',
  accessReviewed: true,
  decision: 'retain',
  ...o,
})
const ids = (tasks: Task[]) => tasks.map((t) => t.id)
const titles = (tasks: Task[]) => tasks.map((t) => t.title)
const GENERAL = ['record-checks:-:-', 'handover-notes:-:-']

describe('generateTasks', () => {
  it('only produces the two general tasks for a healthy account', () => {
    const tasks = generateTasks([acct()], [entry()])
    expect(ids(tasks)).toEqual(GENERAL)
    expect(titles(tasks)).toEqual(['Record who checked each task and when', 'Collect handover notes from outgoing officers'])
    expect(tasks.every((t) => t.priority === 'low' && t.source === 'auto' && t.status === 'todo')).toBe(true)
  })

  it('unclear owner -> high "Confirm who owns"', () => {
    const [t] = generateTasks([acct({ ownershipStatus: 'unclear' })], [])
    expect(t).toMatchObject({ id: 'confirm-owner:ig:-', title: 'Confirm who owns Instagram', priority: 'high', accountId: 'ig' })
  })

  it('former officer owner -> high transfer task', () => {
    const [t] = generateTasks([acct({ ownershipStatus: 'former_officer' })], [])
    expect(t).toMatchObject({ title: 'Transfer ownership of Instagram to a current officer', priority: 'high' })
  })

  it('unconfirmed incoming access -> medium login task', () => {
    const [t] = generateTasks([acct({ incomingAccess: 'unconfirmed' })], [])
    expect(t).toMatchObject({ title: 'Confirm incoming leader can log in to Instagram', priority: 'medium' })
  })

  it.each(['former_officer', 'unknown'] as const)('recovery %s -> high recovery task', (recoveryStatus) => {
    const [t] = generateTasks([acct({ recoveryStatus })], [])
    expect(t).toMatchObject({
      title: 'Update recovery contact for Instagram',
      priority: 'high',
      category: 'Recovery & admin continuity',
    })
  })

  it.each(['retain', 'undecided'] as const)('former officer with decision %s -> high remove task', (decision) => {
    const [t] = generateTasks([acct()], [entry({ officerStatus: 'former', decision, accessReviewed: false })])
    expect(t).toMatchObject({
      id: 'remove-former-access:ig:e1',
      title: "Review and remove Leo's access to Instagram",
      priority: 'high',
    })
  })

  it('former officer marked for removal -> high "Confirm … was removed" task (not cleared)', () => {
    const [t] = generateTasks([acct()], [entry({ officerStatus: 'former', decision: 'remove' })])
    expect(t).toMatchObject({
      id: 'confirm-removed:ig:e1',
      title: 'Confirm Leo was removed from Instagram',
      priority: 'high',
      category: 'Account access & ownership',
    })
  })

  it('switching a former officer to "remove" swaps the task and keeps it open until verified', () => {
    const former = entry({ officerStatus: 'former', decision: 'undecided' })
    const before = generateTasks([acct()], [former])
    const after = mergeTasks(before, generateTasks([acct()], [{ ...former, decision: 'remove' }]))
    expect(ids(after)).toEqual(['confirm-removed:ig:e1', ...GENERAL])
    expect(after[0].status).toBe('todo')
    // Still open on the next sync until someone marks it done with a note
    expect(mergeTasks(after, generateTasks([acct()], [{ ...former, decision: 'remove' }]))[0].status).toBe('todo')
  })

  it('a verified removal stays done while the access entry remains', () => {
    const removed = entry({ officerStatus: 'former', decision: 'remove' })
    const done = generateTasks([acct()], [removed]).map((t) =>
      t.id === 'confirm-removed:ig:e1' ? { ...t, status: 'done' as const, verificationNote: 'Checked member list Nov 20' } : t,
    )
    expect(mergeTasks(done, generateTasks([acct()], [removed]))[0]).toMatchObject({ status: 'done', verificationNote: 'Checked member list Nov 20' })
  })

  it('unreviewed access -> medium review task', () => {
    const [t] = generateTasks([acct()], [entry({ accessReviewed: false })])
    expect(t).toMatchObject({ id: 'review-access:ig:e1', title: "Review Leo's access to Instagram", priority: 'medium' })
  })

  it('does not duplicate a review task when the remove task already covers that person', () => {
    const tasks = generateTasks([acct()], [entry({ officerStatus: 'former', decision: 'undecided', accessReviewed: false })])
    expect(ids(tasks)).toEqual(['remove-former-access:ig:e1', ...GENERAL])
  })

  it('unreviewed former officer marked for removal only gets the confirm-removed task', () => {
    const tasks = generateTasks([acct()], [entry({ officerStatus: 'former', decision: 'remove', accessReviewed: false })])
    expect(ids(tasks)).toEqual(['confirm-removed:ig:e1', ...GENERAL])
  })

  it('Storage/Files -> medium file ownership task in Files category', () => {
    const [t] = generateTasks([acct({ category: 'Storage/Files', serviceName: 'Google Drive' })], [])
    expect(t).toMatchObject({
      title: 'Confirm shared files/folders for Google Drive are owned by a club account',
      priority: 'medium',
      category: 'Files & document transfer',
    })
  })

  it.each(['Email', 'Social Media', 'Finance/Payments'] as const)('%s -> high 2-step verification task', (category) => {
    const tasks = generateTasks([acct({ category })], [])
    expect(tasks[0]).toMatchObject({
      id: 'two-step-holder:ig:-',
      title: 'Confirm who holds 2-step verification for Instagram',
      priority: 'high',
      category: 'Recovery & admin continuity',
    })
    expect(tasks).toHaveLength(3)
  })

  it.each(['Storage/Files', 'Website', 'Communication', 'Other'] as const)('%s gets no 2-step task', (category) => {
    expect(ids(generateTasks([acct({ category })], [])).some((id) => id.startsWith('two-step-holder'))).toBe(false)
  })

  it('Storage/Files -> high "move files out of personal accounts" and medium "mark sensitive files"', () => {
    const tasks = generateTasks([acct({ category: 'Storage/Files', serviceName: 'Google Drive' })], [])
    expect(tasks.find((t) => t.id === 'move-personal-files:ig:-')).toMatchObject({
      title: "Move club files out of graduating officers' personal/school accounts",
      priority: 'high',
      category: 'Files & document transfer',
      accountId: 'ig',
    })
    expect(tasks.find((t) => t.id === 'restrict-sensitive-files:ig:-')).toMatchObject({
      title: 'Mark sensitive files (e.g. past applicant notes) and limit who can see them',
      priority: 'medium',
      category: 'Files & document transfer',
    })
    expect(ids(generateTasks([acct({ category: 'Email' })], [])).some((id) => /personal-files|sensitive-files/.test(id))).toBe(false)
  })

  it('ignores access entries belonging to other accounts', () => {
    expect(ids(generateTasks([acct()], [entry({ accountId: 'other', accessReviewed: false })]))).toEqual(GENERAL)
  })

  it('produces stable, unique ids', () => {
    const { accounts, accessEntries } = buildSampleData()
    const a = ids(generateTasks(accounts, accessEntries))
    expect(new Set(a).size).toBe(a.length)
    expect(ids(generateTasks(accounts, accessEntries))).toEqual(a)
  })
})

describe('mergeTasks', () => {
  const broken = acct({ ownershipStatus: 'unclear', incomingAccess: 'unconfirmed' })

  it('keeps status, assignee, note, and date of existing tasks', () => {
    const first = generateTasks([broken], [])
    const progressed = first.map((t) =>
      t.id === 'confirm-owner:ig:-'
        ? { ...t, status: 'done' as const, assignee: 'Sam', verificationNote: 'Asked Leo', completedDate: '2026-11-20' }
        : t.id === 'confirm-incoming-access:ig:-'
          ? { ...t, assignee: 'Maya' }
          : t,
    )
    const merged = mergeTasks(progressed, generateTasks([broken], []))
    expect(merged.find((t) => t.id === 'confirm-owner:ig:-')).toMatchObject({
      status: 'done',
      assignee: 'Sam',
      verificationNote: 'Asked Leo',
      completedDate: '2026-11-20',
    })
    expect(merged.find((t) => t.id === 'confirm-incoming-access:ig:-')?.assignee).toBe('Maya')
  })

  it('drops auto tasks whose issue is fixed if still to-do', () => {
    const before = generateTasks([broken], [])
    const after = mergeTasks(before, generateTasks([acct({ ownershipStatus: 'unclear' })], []))
    expect(ids(after)).not.toContain('confirm-incoming-access:ig:-')
  })

  it('keeps completed auto tasks even after the issue is fixed', () => {
    const before = generateTasks([broken], []).map((t) =>
      t.id === 'confirm-incoming-access:ig:-' ? { ...t, status: 'done' as const, verificationNote: 'Logged in Nov 20' } : t,
    )
    const after = mergeTasks(before, generateTasks([acct({ ownershipStatus: 'unclear' })], []))
    expect(after.find((t) => t.id === 'confirm-incoming-access:ig:-')?.status).toBe('done')
  })

  it('always keeps manual tasks', () => {
    const manual: Task = { ...generateTasks([], [])[0], id: 'task-1', title: 'Buy new robot parts', source: 'manual' }
    expect(ids(mergeTasks([manual], generateTasks([], [])))).toContain('task-1')
  })

  it('updates the title when an account is renamed, keeping progress', () => {
    const before = generateTasks([broken], []).map((t) => ({ ...t, assignee: 'Sam' }))
    const after = mergeTasks(before, generateTasks([{ ...broken, serviceName: 'Insta' }], []))
    expect(after.find((t) => t.id === 'confirm-owner:ig:-')).toMatchObject({ title: 'Confirm who owns Insta', assignee: 'Sam' })
  })

  it('is idempotent', () => {
    const data = syncTasks(buildSampleData())
    expect(syncTasks(data)).toEqual(data)
  })
})

describe('syncTasks with sample data', () => {
  it('keeps the demo progress and adds generated tasks', () => {
    const data = syncTasks(buildSampleData())
    const done = data.tasks.filter((t) => t.status === 'done')
    expect(done.map((t) => t.id).sort()).toEqual(
      ['confirm-incoming-access:gmail:-', 'handover-notes:-:-', 'manual-canva-remove-leo', 'transfer-ownership:discord:-'].sort(),
    )
    expect(ids(data.tasks)).toContain(makeTaskId('confirm-owner', 'linktree'))
    expect(ids(data.tasks)).toContain(makeTaskId('remove-former-access', 'drive', 'drive-1'))
    expect(data.tasks.filter((t) => t.status === 'todo' && t.priority === 'high').length).toBeGreaterThan(5)
  })
})
