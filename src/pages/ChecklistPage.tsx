import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TaskForm from '../components/TaskForm'
import { useAgent } from '../lib/agent/AgentProvider'
import TaskItem, { AssigneeOptions } from '../components/TaskItem'
import { Button, Card, PageHeader, Select, inputClass } from '../components/ui'
import { useStore } from '../lib/store'
import { UNASSIGNED, assigneesOf, filterTasks, sortTasks, taskStats, type TaskFilters } from '../lib/tasks'
import { TASK_CATEGORIES, type Priority, type TaskStatus } from '../types'

const STATUS_OPTIONS: Array<{ value: TaskFilters['status']; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To do' },
  { value: 'done', label: 'Done' },
]
const PRIORITY_OPTIONS: Array<{ value: TaskFilters['priority']; label: string }> = [
  { value: 'all', label: 'Any priority' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export default function ChecklistPage() {
  const { data } = useStore()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const agent = useAgent()

  const status = (['todo', 'done'].includes(params.get('status') ?? '') ? params.get('status') : 'all') as 'all' | TaskStatus
  const priority = (['high', 'medium', 'low'].includes(params.get('priority') ?? '') ? params.get('priority') : 'all') as
    | 'all'
    | Priority
  const assignee = params.get('assignee') || 'all'
  const filters: TaskFilters = { status, priority, assignee }

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const names = assigneesOf(data.tasks)
  const stats = taskStats(data.tasks)
  const visible = sortTasks(filterTasks(data.tasks, filters))
  const filtered = status !== 'all' || priority !== 'all' || assignee !== 'all'

  return (
    <div>
      <PageHeader
        title="Handover checklist"
        intro="Genera builds this list from your accounts and access map, and updates it as you make changes. A task only counts as done when someone confirms it and writes down how."
        actions={
          <>
          <Button onClick={agent.suggestTasks} title="Ask the Genera agent for tasks the checklist doesn't cover">
            ✨ Suggest tasks
          </Button>
          <Button variant="primary" data-guide="add-task" onClick={() => setAdding(true)}>
            + Add task
          </Button>
          </>
        }
      />

      <Card className="mb-4 p-4">
        <div className="flex items-center justify-between text-sm">
          <span>
            <strong>{stats.done}</strong> of {stats.total} done · <strong>{stats.outstanding}</strong> left
          </span>
          <span className="text-muted">{stats.percent}%</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-raised" role="progressbar" aria-valuenow={stats.percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-2 rounded-full bg-accent" style={{ width: `${stats.percent}%` }} />
        </div>
      </Card>

      <div className="no-print mb-4 flex flex-wrap gap-3 text-sm" data-guide="checklist-filters">
        <label>
          <span className="mr-2 text-soft">Status</span>
          <Select ariaLabel="Status" className={`${inputClass} inline-block w-auto`} value={status} onChange={(v) => setFilter('status', v)} options={STATUS_OPTIONS} />
        </label>
        <label>
          <span className="mr-2 text-soft">Priority</span>
          <Select ariaLabel="Priority" className={`${inputClass} inline-block w-auto`} value={priority} onChange={(v) => setFilter('priority', v)} options={PRIORITY_OPTIONS} />
        </label>
        <label>
          <span className="mr-2 text-soft">Assigned to</span>
          <Select
            ariaLabel="Assignee"
            className={`${inputClass} inline-block w-auto`}
            value={assignee}
            onChange={(v) => setFilter('assignee', v)}
            options={[
              { value: 'all', label: 'Anyone' },
              { value: UNASSIGNED, label: 'Nobody yet' },
              ...names.map((n) => ({ value: n, label: n })),
            ]}
          />
        </label>
        {filtered && (
          <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
            Clear filters
          </Button>
        )}
      </div>

      <AssigneeOptions names={names} />

      <div className="space-y-6">
        {TASK_CATEGORIES.map((category) => {
          const tasks = visible.filter((t) => t.category === category)
          const all = data.tasks.filter((t) => t.category === category)
          const doneCount = all.filter((t) => t.status === 'done').length
          return (
            <section key={category}>
              <h2 className="mb-2 flex items-baseline justify-between text-lg font-semibold">
                {category}
                <span className="text-sm font-normal text-muted">
                  {doneCount}/{all.length} done
                </span>
              </h2>
              <Card>
                {tasks.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted">{filtered ? 'No tasks match these filters.' : 'Nothing here yet.'}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {tasks.map((t) => (
                      <TaskItem key={t.id} task={t} />
                    ))}
                  </ul>
                )}
              </Card>
            </section>
          )
        })}
      </div>

      {adding && <TaskForm onClose={() => setAdding(false)} />}
    </div>
  )
}
