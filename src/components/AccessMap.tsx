import { useState, type FormEvent } from 'react'
import { DECISION_LABELS, OFFICER_LABELS, type AccessEntry } from '../types'
import { SECRET_WARNING, looksLikeSecret, newId } from '../lib/data'
import { isFormerWithAccess } from '../lib/flags'
import { useStore } from '../lib/store'
import { Badge, Button, Select, inputClass, optionsFrom } from './ui'

const small = `${inputClass} py-1`
// One grid used for the header and every row. When there is less than 800px of room, rows stack as cards.
const ROW_GRID = '@min-[800px]:grid @min-[800px]:grid-cols-[minmax(10rem,2fr)_minmax(7.5rem,1fr)_5.5rem_minmax(10.5rem,1fr)_4.5rem] @min-[800px]:items-start @min-[800px]:gap-3'
/** Field label shown only on phones (the header row labels the columns on larger screens). */
const MobileLabel = ({ children }: { children: string }) => (
  <span className="mb-1 block text-sm font-medium text-muted @min-[800px]:hidden">{children}</span>
)

function AccessRow({ entry }: { entry: AccessEntry }) {
  const { data, saveAccess, deleteAccess } = useStore()
  const stillHasAccess = isFormerWithAccess(entry, data.tasks)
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
    <li className={`space-y-3 px-3 py-3 @min-[800px]:space-y-0 ${ROW_GRID}`}>
      <div>
        <MobileLabel>Person or role</MobileLabel>
        <input
          aria-label="Person or role"
          className={small}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {error && <p className="mt-1 text-sm text-danger">{error}</p>}
        {entry.aiSuggested && (
          <div className="mt-1">
            <Badge tone="indigo">Suggested by Genera</Badge>
          </div>
        )}
        {stillHasAccess && (
          <div className="mt-1">
            <Badge tone="red">Former officer still has access</Badge>
          </div>
        )}
        {entry.officerStatus === 'former' && entry.decision === 'remove' && (
          <p className="mt-1 text-sm text-muted">
            {stillHasAccess
              ? 'Marked for removal. Remove them in the service, then mark "Confirm … was removed" done on the checklist.'
              : 'Removal confirmed on the checklist.'}
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 @min-[800px]:contents">
        <div>
          <MobileLabel>Officer</MobileLabel>
          <Select ariaLabel="Officer status" className={small} value={entry.officerStatus} onChange={(v) => save({ officerStatus: v })} options={optionsFrom(OFFICER_LABELS)} />
        </div>
        <label className="flex items-center gap-2 @min-[800px]:justify-center @min-[800px]:pt-1.5">
          <input
            type="checkbox"
            aria-label="Access reviewed"
            className="h-4 w-4 accent-accent"
            checked={entry.accessReviewed}
            onChange={(e) => save({ accessReviewed: e.target.checked })}
          />
          <span className="text-sm @min-[800px]:hidden">Reviewed</span>
        </label>
      </div>
      <div className="flex items-end gap-2 @min-[800px]:contents">
        <div className="flex-1">
          <MobileLabel>Decision</MobileLabel>
          <Select ariaLabel="Decision" className={small} value={entry.decision} onChange={(v) => save({ decision: v })} options={optionsFrom(DECISION_LABELS)} />
        </div>
        <Button
          variant="ghost"
          className="text-danger"
          onClick={() => window.confirm(`Remove ${entry.personOrRole} from this access list?`) && deleteAccess(entry.id)}
        >
          Delete
        </Button>
      </div>
    </li>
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
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 border-t border-line p-3">
      <label className="min-w-0 flex-1 basis-full text-sm @min-[800px]:basis-48">
        <span className="mb-1 block text-soft">Add a person or role</span>
        <input className={inputClass} placeholder='e.g. "Maya Chen (Treasurer)"' value={personOrRole} onChange={(e) => setPerson(e.target.value)} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-soft">Officer status</span>
        <Select className={inputClass} value={officerStatus} onChange={setOfficer} options={optionsFrom(OFFICER_LABELS)} />
      </label>
      <Button type="submit" variant="primary">
        Add
      </Button>
      {error && <p className="w-full text-sm text-danger">{error}</p>}
    </form>
  )
}

export default function AccessMap({ accountId }: { accountId: string }) {
  const { data } = useStore()
  const entries = data.accessEntries.filter((e) => e.accountId === accountId)
  return (
    <div>
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-soft">Nobody listed yet. Add everyone who can log in or manage this account, including former officers.</p>
      ) : (
        <>
          <div className={`hidden bg-raised px-3 py-2 text-sm font-medium text-soft ${ROW_GRID}`} aria-hidden="true">
            <span>Person or role</span>
            <span>Officer</span>
            <span className="text-center">Reviewed?</span>
            <span>Decision</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {entries.map((e) => (
              <AccessRow key={e.id} entry={e} />
            ))}
          </ul>
        </>
      )}
      <AddAccessForm accountId={accountId} />
    </div>
  )
}
