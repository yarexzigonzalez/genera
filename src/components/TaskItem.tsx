import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Task } from '../types'
import { SECRET_WARNING, looksLikeSecret } from '../lib/data'
import { useStore } from '../lib/store'
import { reopenTask } from '../lib/tasks'
import MarkDoneDialog from './MarkDoneDialog'
import TaskForm from './TaskForm'
import { Badge, Button, inputClass } from './ui'

const priorityTone = { high: 'red', medium: 'amber', low: 'slate' } as const

export default function TaskItem({ task, showAccount = true }: { task: Task; showAccount?: boolean }) {
  const { data, saveTask, deleteTask } = useStore()
  const [dialog, setDialog] = useState<'done' | 'edit' | null>(null)
  const [assignee, setAssignee] = useState(task.assignee)
  const [error, setError] = useState('')
  useEffect(() => setAssignee(task.assignee), [task.assignee])
  const account = data.accounts.find((a) => a.id === task.accountId)
  const done = task.status === 'done'

  function commitAssignee() {
    if (looksLikeSecret(assignee)) return setError(SECRET_WARNING)
    setError('')
    if (assignee.trim() !== task.assignee) saveTask({ ...task, assignee: assignee.trim() })
  }

  return (
    <li className={`flex flex-col gap-3 px-4 py-3 @min-[640px]:flex-row @min-[640px]:items-start ${done ? 'bg-raised/60' : ''}`}>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {done ? <Badge tone="green">✓ Done</Badge> : <Badge tone={priorityTone[task.priority]}>{task.priority} priority</Badge>}
          <span className={`font-medium ${done ? 'text-muted' : ''}`}>{task.title}</span>
          {task.aiSuggested ? <Badge tone="indigo">Suggested by Genera</Badge> : task.source === 'manual' && <Badge tone="indigo">Added by you</Badge>}
        </div>
        {showAccount && account && (
          <Link to={`/accounts/${account.id}`} className="text-sm text-accent hover:underline">
            {account.serviceName}
          </Link>
        )}
        {done && (
          <p className="mt-1 text-sm text-soft">
            <span className="text-muted">Verified by {task.assignee || 'someone (name not recorded)'} on {task.completedDate}:</span>{' '}
            {task.verificationNote}
          </p>
        )}
        {!done && (
          <label className="mt-2 flex items-center gap-2 whitespace-nowrap text-sm text-soft">
            Assigned to
            <input
              list="assignee-options"
              className={`${inputClass.replace("w-full", "w-48")} py-1 text-sm`}
              placeholder="Nobody yet"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              onBlur={commitAssignee}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
          </label>
        )}
        {error && <p className="mt-1 text-sm text-danger">{error}</p>}
      </div>
      <div className="flex flex-wrap gap-2 @min-[640px]:justify-end">
        {done ? (
          <Button variant="ghost" onClick={() => saveTask(reopenTask(task))}>
            Reopen
          </Button>
        ) : (
          <Button variant="primary" onClick={() => setDialog('done')}>
            Mark done…
          </Button>
        )}
        {task.source === 'manual' && (
          <>
            <Button variant="ghost" onClick={() => setDialog('edit')}>
              Edit
            </Button>
            <Button
              variant="ghost"
              className="text-danger"
              onClick={() => window.confirm(`Delete the task "${task.title}"?`) && deleteTask(task.id)}
            >
              Delete
            </Button>
          </>
        )}
      </div>
      {dialog === 'done' && <MarkDoneDialog task={{ ...task, assignee: assignee.trim() }} onClose={() => setDialog(null)} />}
      {dialog === 'edit' && <TaskForm initial={task} onClose={() => setDialog(null)} />}
    </li>
  )
}

/** Shared <datalist> so assignee inputs suggest names already in use. */
export function AssigneeOptions({ names }: { names: string[] }) {
  return (
    <datalist id="assignee-options">
      {names.map((n) => (
        <option key={n} value={n} />
      ))}
    </datalist>
  )
}
