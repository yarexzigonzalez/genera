import { useState, type FormEvent } from 'react'
import type { Task } from '../types'
import { today } from '../lib/data'
import { useStore } from '../lib/store'
import { completeTask } from '../lib/tasks'
import { Button, Field, Modal, inputClass } from './ui'

export default function MarkDoneDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const { saveTask } = useStore()
  const [note, setNote] = useState(task.verificationNote)
  const [date, setDate] = useState(task.completedDate || today())
  const [assignee, setAssignee] = useState(task.assignee)
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const r = completeTask(task, { note, date, assignee })
    if (!r.ok) return setError(r.error)
    saveTask(r.value)
    onClose()
  }

  return (
    <Modal title="Mark as done" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm font-medium">{task.title}</p>
        <p className="text-sm text-slate-600">
          "Done" means a person checked it. Write down how you confirmed it so the next leader can trust this record.
        </p>
        <Field label="How did you confirm it? (required)" hint="No passwords or codes. Describe what you did, not the login details.">
          <textarea
            autoFocus
            rows={3}
            className={inputClass}
            placeholder="e.g. Logged in as new president on Nov 20"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Who checked it?">
            <input className={inputClass} value={assignee} onChange={(e) => setAssignee(e.target.value)} />
          </Field>
          <Field label="Date done">
            <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            Mark done
          </Button>
        </div>
      </form>
    </Modal>
  )
}
