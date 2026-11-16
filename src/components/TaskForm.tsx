import { useState, type FormEvent } from 'react'
import { PRIORITY_LABELS, TASK_CATEGORIES, type Task } from '../types'
import { SECRET_WARNING, looksLikeSecret, newId } from '../lib/data'
import { useStore } from '../lib/store'
import { Button, Field, Modal, Select, inputClass, optionsFrom } from './ui'

/** Add or edit a manual task. */
export default function TaskForm({ initial, onClose }: { initial?: Task; onClose: () => void }) {
  const { data, saveTask } = useStore()
  const [t, setT] = useState<Task>(
    initial ?? {
      id: newId('task'),
      title: '',
      category: 'Account access & ownership',
      priority: 'medium',
      accountId: '',
      status: 'todo',
      assignee: '',
      verificationNote: '',
      completedDate: '',
      source: 'manual',
    },
  )
  const [error, setError] = useState('')
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setT((p) => ({ ...p, [k]: v }))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!t.title.trim()) return setError('Describe the task.')
    if (looksLikeSecret(t.title) || looksLikeSecret(t.assignee)) return setError(SECRET_WARNING)
    saveTask({ ...t, title: t.title.trim(), assignee: t.assignee.trim() })
    onClose()
  }

  return (
    <Modal title={initial ? 'Edit task' : 'Add a task'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Task">
          <input autoFocus className={inputClass} value={t.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Section">
            <Select value={t.category} onChange={(v) => set('category', v)} options={TASK_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Priority">
            <Select value={t.priority} onChange={(v) => set('priority', v)} options={optionsFrom(PRIORITY_LABELS)} />
          </Field>
        </div>
        <Field label="Related account (optional)">
          <Select
            value={t.accountId}
            onChange={(v) => set('accountId', v)}
            options={[{ value: '', label: 'None' }, ...data.accounts.map((a) => ({ value: a.id, label: a.serviceName }))]}
          />
        </Field>
        <Field label="Assigned to (optional)">
          <input className={inputClass} value={t.assignee} onChange={(e) => set('assignee', e.target.value)} />
        </Field>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            {initial ? 'Save' : 'Add task'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
