import type { Priority, Task, TaskStatus } from '../types.js'
import { SECRET_WARNING, looksLikeSecret } from './data.js'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Marking done requires a person's verification note and a date. */
export function completeTask(task: Task, input: { note: string; date: string; assignee: string }): Result<Task> {
  const note = input.note.trim()
  if (!note) return { ok: false, error: 'Write how you confirmed this, e.g. "Logged in as new president on Nov 20".' }
  if (looksLikeSecret(note) || looksLikeSecret(input.assignee)) return { ok: false, error: SECRET_WARNING }
  if (!DATE_RE.test(input.date)) return { ok: false, error: 'Pick the date it was done.' }
  return {
    ok: true,
    value: { ...task, status: 'done', verificationNote: note, completedDate: input.date, assignee: input.assignee.trim() },
  }
}

/** Moves a task back to to-do. The note is kept so nothing typed is lost; the date is cleared. */
export function reopenTask(task: Task): Task {
  return { ...task, status: 'todo', completedDate: '' }
}

export const UNASSIGNED = '__unassigned'

export interface TaskFilters {
  status: 'all' | TaskStatus
  priority: 'all' | Priority
  /** 'all', UNASSIGNED, or an assignee name */
  assignee: string
}

export function filterTasks(tasks: Task[], f: TaskFilters): Task[] {
  return tasks.filter(
    (t) =>
      (f.status === 'all' || t.status === f.status) &&
      (f.priority === 'all' || t.priority === f.priority) &&
      (f.assignee === 'all' || (f.assignee === UNASSIGNED ? !t.assignee.trim() : t.assignee.trim() === f.assignee)),
  )
}

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

/** To-do before done, then high -> low priority. Stable otherwise. */
export function sortTasks(tasks: Task[]): Task[] {
  return tasks
    .map((t, i) => ({ t, i }))
    .sort(
      (a, b) =>
        Number(a.t.status === 'done') - Number(b.t.status === 'done') ||
        PRIORITY_ORDER[a.t.priority] - PRIORITY_ORDER[b.t.priority] ||
        a.i - b.i,
    )
    .map((x) => x.t)
}

export function assigneesOf(tasks: Task[]): string[] {
  return [...new Set(tasks.map((t) => t.assignee.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

export function taskStats(tasks: Task[]) {
  const done = tasks.filter((t) => t.status === 'done').length
  const openHigh = tasks.filter((t) => t.status === 'todo' && t.priority === 'high').length
  return { total: tasks.length, done, outstanding: tasks.length - done, openHigh, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 }
}
