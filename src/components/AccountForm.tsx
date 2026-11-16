import { useState, type FormEvent } from 'react'
import {
  CATEGORIES,
  INCOMING_LABELS,
  OWNERSHIP_LABELS,
  RECOVERY_LABELS,
  type Account,
} from '../types'
import { SECRET_WARNING, looksLikeSecret, newId } from '../lib/data'
import { useStore } from '../lib/store'
import { Button, Field, Modal, NoSecretsNote, Select, inputClass, optionsFrom } from './ui'

export function blankAccount(): Account {
  return {
    id: newId('acct'),
    serviceName: '',
    category: 'Other',
    purpose: '',
    responsibleOwner: '',
    ownershipStatus: 'unclear',
    incomingAccess: 'unconfirmed',
    recoveryStatus: 'unknown',
    notes: '',
  }
}

export default function AccountForm({
  initial,
  onClose,
  onSaved,
}: {
  initial?: Account
  onClose: () => void
  onSaved?: (a: Account) => void
}) {
  const { saveAccount } = useStore()
  const [a, setA] = useState<Account>(initial ?? blankAccount())
  const [error, setError] = useState('')
  const set = <K extends keyof Account>(k: K, v: Account[K]) => setA((prev) => ({ ...prev, [k]: v }))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!a.serviceName.trim()) return setError('Please enter the name of the service.')
    if ([a.serviceName, a.purpose, a.responsibleOwner, a.notes].some(looksLikeSecret)) return setError(SECRET_WARNING)
    const saved = { ...a, serviceName: a.serviceName.trim(), responsibleOwner: a.responsibleOwner.trim() }
    saveAccount(saved)
    onSaved?.(saved)
    onClose()
  }

  return (
    <Modal title={initial ? `Edit ${initial.serviceName}` : 'Add an account'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <NoSecretsNote />
        <Field label="Service name" hint='For example "Instagram (@ourclub)" or "Club Gmail".'>
          <input autoFocus className={inputClass} value={a.serviceName} onChange={(e) => set('serviceName', e.target.value)} />
        </Field>
        <Field label="Category">
          <Select value={a.category} onChange={(v) => set('category', v)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        </Field>
        <Field label="What is it used for?">
          <input className={inputClass} value={a.purpose} onChange={(e) => set('purpose', e.target.value)} />
        </Field>
        <Field label="Who is responsible for it?" hint='A person or a role, e.g. "Treasurer".'>
          <input className={inputClass} value={a.responsibleOwner} onChange={(e) => set('responsibleOwner', e.target.value)} />
        </Field>
        <Field label="Who owns it right now?">
          <Select value={a.ownershipStatus} onChange={(v) => set('ownershipStatus', v)} options={optionsFrom(OWNERSHIP_LABELS)} />
        </Field>
        <Field label="Can the incoming leader log in?">
          <Select value={a.incomingAccess} onChange={(v) => set('incomingAccess', v)} options={optionsFrom(INCOMING_LABELS)} />
        </Field>
        <Field
          label="Whose email/phone is the recovery contact?"
          hint="Just pick whose it is. Don't type the actual email address or phone number."
        >
          <Select value={a.recoveryStatus} onChange={(v) => set('recoveryStatus', v)} options={optionsFrom(RECOVERY_LABELS)} />
        </Field>
        <Field label="Notes" hint="Anything useful for the handover. No passwords or codes.">
          <textarea rows={3} className={inputClass} value={a.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            {initial ? 'Save changes' : 'Add account'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
