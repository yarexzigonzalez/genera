import { describe, expect, it } from 'vitest'
import type { Task } from '../types.js'
import { UNASSIGNED, completeTask, filterTasks, reopenTask, sortTasks, taskStats } from './tasks.js'

const t = (o: Partial<Task> = {}): Task => ({
  id: 'x',
  title: 'Do it',
  category: 'Account access & ownership',
  priority: 'medium',
  accountId: '',
  status: 'todo',
  assignee: '',
  verificationNote: '',
  completedDate: '',
  source: 'auto',
  ...o,
})

describe('completeTask', () => {
  it('requires a verification note', () => {
    expect(completeTask(t(), { note: '   ', date: '2026-11-20', assignee: '' }).ok).toBe(false)
  })
  it('requires a valid date', () => {
    expect(completeTask(t(), { note: 'Logged in', date: '', assignee: '' }).ok).toBe(false)
  })
  it('refuses notes that look like passwords', () => {
    expect(completeTask(t(), { note: 'password: abc123', date: '2026-11-20', assignee: '' }).ok).toBe(false)
  })
  it('marks done with note, date, and who checked', () => {
    const r = completeTask(t(), { note: ' Logged in as new president on Nov 20 ', date: '2026-11-20', assignee: ' Sam ' })
    expect(r).toEqual({
      ok: true,
      value: t({ status: 'done', verificationNote: 'Logged in as new president on Nov 20', completedDate: '2026-11-20', assignee: 'Sam' }),
    })
  })
})

describe('reopenTask', () => {
  it('clears the date but keeps the note', () => {
    expect(reopenTask(t({ status: 'done', verificationNote: 'n', completedDate: '2026-11-20' }))).toMatchObject({
      status: 'todo',
      verificationNote: 'n',
      completedDate: '',
    })
  })
})

describe('filterTasks / sortTasks / taskStats', () => {
  const tasks = [
    t({ id: 'a', priority: 'low' }),
    t({ id: 'b', priority: 'high', assignee: 'Sam' }),
    t({ id: 'c', priority: 'high', status: 'done', verificationNote: 'ok' }),
  ]
  it('filters by status, priority, and assignee', () => {
    expect(filterTasks(tasks, { status: 'todo', priority: 'all', assignee: 'all' }).map((x) => x.id)).toEqual(['a', 'b'])
    expect(filterTasks(tasks, { status: 'all', priority: 'high', assignee: 'all' }).map((x) => x.id)).toEqual(['b', 'c'])
    expect(filterTasks(tasks, { status: 'all', priority: 'all', assignee: 'Sam' }).map((x) => x.id)).toEqual(['b'])
    expect(filterTasks(tasks, { status: 'all', priority: 'all', assignee: UNASSIGNED }).map((x) => x.id)).toEqual(['a', 'c'])
  })
  it('sorts to-do first, then by priority', () => {
    expect(sortTasks(tasks).map((x) => x.id)).toEqual(['b', 'a', 'c'])
  })
  it('counts progress', () => {
    expect(taskStats(tasks)).toEqual({ total: 3, done: 1, outstanding: 2, openHigh: 1, percent: 33 })
    expect(taskStats([]).percent).toBe(0)
  })
})
