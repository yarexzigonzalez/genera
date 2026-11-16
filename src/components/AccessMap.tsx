import { useState, type FormEvent } from 'react'
import { DECISION_LABELS, OFFICER_LABELS, type AccessEntry } from '../types'
import { SECRET_WARNING, looksLikeSecret, newId } from '../lib/data'
import { isFormerWithAccess } from '../lib/flags'
import { useStore } from '../lib/store'
import { Badge, Button, Select, inputClass, optionsFrom } from './ui'

const small = `${inputClass} py-1`

function AccessRow({ entry }: { entry: AccessEntry }) {
  const { saveAccess, deleteAccess } = useStore()
  const [name, setName] = useState(entry.personOrRole)
  const [error, setError] = useState('')
  const save = (patch: Partial<AccessEntry>) => saveAccess({ ...entry, ...patch })

  function commitName() {
    const trimmed = name.trim()
    if (!trimmed) return setName(entry.personOrRole)
    if (looksLikeSecret(trimmed)) return setError(SECRET_WARNING)
    setError('')
    if (trimmed !== entry.personOrRole) save({ personOrRole: trimmed })
  }

  return (
    <tr className="align-top">
      <td className="px-3 py-2 min-w-48">
        <input
          aria-label="Person or role"
          className={small}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
        {isFormerWithAccess(entry) && (
          <div className="mt-1">
            <Badge tone="red">Former officer still has access</Badge>
          </div>
        )}
        {entry.officerStatus === 'former' && entry.decision === 'remove' && (
          <p className="mt-1 text-xs text-slate-500">
            Marked for removal. Once they're actually removed in the service, delete this row.
          </p>
        )}
      </td>
      <td className="px-3 py-2">
        <Select ariaLabel="Officer status" className={small} value={entry.officerStatus} onChange={(v) => save({ officerStatus: v })} options={optionsFrom(OFFICER_LABELS)} />
      </td>
      <td className="px-3 py-2 text-center">
        <input
          type="checkbox"
          aria-label="Access reviewed"
          className="h-4 w-4 accent-indigo-600"
          checked={entry.accessReviewed}
          onChange={(e) => save({ accessReviewed: e.target.checked })}
        />
      </td>
      <td className="px-3 py-2">
        <Select ariaLabel="Decision" className={small} value={entry.decision} onChange={(v) => save({ decision: v })} options={optionsFrom(DECISION_LABELS)} />
      </td>
      <td className="px-3 py-2 text-right">
        <Button
          variant="ghost"
          className="text-red-700"
          onClick={() => window.confirm(`Remove ${entry.personOrRole} from this access list?`) && deleteAccess(entry.id)}
        >
          Delete
        </Button>
      </td>
    </tr>
  )
}

function AddAccessForm({ accountId }: { accountId: string }) {
  const { saveAccess } = useStore()
  const [personOrRole, setPerson] = useState('')
  const [officerStatus, setOfficer] = useState<AccessEntry['officerStatus']>('current')
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const name = personOrRole.trim()
    if (!name) return setError('Enter a name or role.')
    if (looksLikeSecret(name)) return setError(SECRET_WARNING)
    saveAccess({ id: newId('access'), accountId, personOrRole: name, officerStatus, accessReviewed: false, decision: 'undecided' })
    setPerson('')
    setError('')
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 border-t border-slate-100 p-3">
      <label className="flex-1 min-w-48 text-sm">
        <span className="block mb-1 text-slate-600">Add a person or role</span>
        <input className={inputClass} placeholder='e.g. "Maya Chen (Treasurer)"' value={personOrRole} onChange={(e) => setPerson(e.target.value)} />
      </label>
      <label className="text-sm">
        <span className="block mb-1 text-slate-600">Officer status</span>
        <Select className={inputClass} value={officerStatus} onChange={setOfficer} options={optionsFrom(OFFICER_LABELS)} />
      </label>
      <Button type="submit" variant="primary">
        Add
      </Button>
      {error && <p className="w-full text-sm text-red-700">{error}</p>}
    </form>
  )
}

export default function AccessMap({ accountId }: { accountId: string }) {
  const { data } = useStore()
  const entries = data.accessEntries.filter((e) => e.accountId === accountId)
  return (
    <div>
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-slate-600">Nobody listed yet. Add everyone who can log in or manage this account, including former officers.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Person or role</th>
                <th className="px-3 py-2 font-medium">Officer</th>
                <th className="px-3 py-2 font-medium text-center">Reviewed?</th>
                <th className="px-3 py-2 font-medium">Decision</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e) => (
                <AccessRow key={e.id} entry={e} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AddAccessForm accountId={accountId} />
    </div>
  )
}
