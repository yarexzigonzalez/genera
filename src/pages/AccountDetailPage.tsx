import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AccessMap from '../components/AccessMap'
import AccountForm from '../components/AccountForm'
import FlagBadges from '../components/FlagBadges'
import TaskItem from '../components/TaskItem'
import { Badge, Button, Card, PageHeader } from '../components/ui'
import { accountFlags } from '../lib/flags'
import { useStore } from '../lib/store'
import { sortTasks } from '../lib/tasks'
import { INCOMING_LABELS, OWNERSHIP_LABELS, RECOVERY_LABELS } from '../types'

export default function AccountDetailPage() {
  const { id } = useParams()
  const { data, deleteAccount } = useStore()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const account = data.accounts.find((a) => a.id === id)

  if (!account) {
    return (
      <div>
        <h1 className="text-2xl font-bold">Account not found</h1>
        <Link to="/accounts" className="text-accent underline">
          Back to accounts
        </Link>
      </div>
    )
  }

  const flags = accountFlags(account, data.accessEntries, data.tasks)
  const tasks = sortTasks(data.tasks.filter((t) => t.accountId === account.id))
  const fields: Array<[string, string]> = [
    ['Category', account.category],
    ['Used for', account.purpose || '—'],
    ['Responsible', account.responsibleOwner || 'Not set'],
    ['Who owns it now', OWNERSHIP_LABELS[account.ownershipStatus]],
    ['Incoming leader can log in', INCOMING_LABELS[account.incomingAccess]],
    ['Recovery contact belongs to', RECOVERY_LABELS[account.recoveryStatus]],
    ['Notes', account.notes || '—'],
  ]

  return (
    <div className="space-y-6">
      <div>
        <Link to="/accounts" className="text-sm text-accent hover:underline">
          ← All accounts
        </Link>
      </div>
      <PageHeader
        title={account.serviceName}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>Edit details</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm(`Delete ${account.serviceName} and its access list? Completed checklist items are kept.`)) {
                  deleteAccount(account.id)
                  navigate('/accounts')
                }
              }}
            >
              Delete account
            </Button>
          </>
        }
      />
      {account.aiSuggested && <Badge tone="indigo">Updated from a Genera suggestion</Badge>}
      <FlagBadges flags={flags} accountId={account.id} />

      <div className="grid items-start gap-6 @min-[1280px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <dl className="divide-y divide-line">
              {fields.map(([k, v]) => (
                <div key={k} className="grid grid-cols-1 gap-1 px-4 py-3 @min-[640px]:grid-cols-3">
                  <dt className="text-sm font-medium text-soft">{k}</dt>
                  <dd className="text-sm @min-[640px]:col-span-2 whitespace-pre-wrap">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <section>
            <h2 className="text-lg font-semibold">Access map</h2>
            <p className="mb-2 text-sm text-soft">
              Who can get into this account? Mark each person as reviewed once you've looked at their access, and decide whether they keep it.
            </p>
            <Card>
              <AccessMap accountId={account.id} />
            </Card>
          </section>
        </div>
        <div className="min-w-0">
          <section>
            <h2 className="text-lg font-semibold">Checklist tasks for this account</h2>
            <p className="mb-2 text-sm text-soft">These update automatically when you change the details or access map above.</p>
            <Card>
              {tasks.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted">No tasks for this account.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {tasks.map((t) => (
                    <TaskItem key={t.id} task={t} showAccount={false} />
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </div>
      </div>

      {editing && <AccountForm initial={account} onClose={() => setEditing(false)} />}
    </div>
  )
}
