import { Link, useNavigate } from 'react-router-dom'
import StatCard from '../components/StatCard'
import { Badge, Button, Card, NoSecretsNote, PageHeader } from '../components/ui'
import { accountFlags, matchesFlagFilter } from '../lib/flags'
import { useStore } from '../lib/store'
import { sortTasks, taskStats } from '../lib/tasks'

function StartHere() {
  const { loadDemo } = useStore()
  const navigate = useNavigate()
  const steps = [
    ['List your club accounts', 'Email, shared drives, social media, website, payment apps, chat servers… anything the club logs in to.'],
    ['Write down who has access', 'For each account, list every person or role who can log in, including former officers.'],
    ['Work through the checklist', 'ClubSec turns gaps into tasks. Mark each one done only after a person confirms it, and note how.'],
    ['Print the handover report', 'Save it as a PDF and keep it with your club records.'],
  ]
  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">Start here</h2>
      <p className="mt-1 text-sm text-slate-600">
        ClubSec helps an incoming leader find out who controls the club's accounts and hand them over properly. It takes about 30 minutes.
      </p>
      <ol className="mt-4 space-y-3">
        {steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">{i + 1}</span>
            <div>
              <div className="font-medium">{title}</div>
              <div className="text-sm text-slate-600">{body}</div>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => navigate('/accounts')}>
          Add your first account
        </Button>
        <Button onClick={loadDemo}>Try it with demo data</Button>
      </div>
      <NoSecretsNote className="mt-5" />
    </Card>
  )
}

export default function DashboardPage() {
  const { data } = useStore()
  const flagsByAccount = data.accounts.map((a) => accountFlags(a, data.accessEntries, data.tasks))
  const ownershipProblems = flagsByAccount.filter((f) => matchesFlagFilter(f, 'ownership')).length
  const incomingUnconfirmed = flagsByAccount.filter((f) => f.includes('incoming_unconfirmed')).length
  const stats = taskStats(data.tasks)
  const nextUp = sortTasks(data.tasks.filter((t) => t.status === 'todo')).slice(0, 5)

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.clubName ? `${data.clubName} handover` : 'Dashboard'}
        intro="An overview of what you've mapped and what's left. Everything here is based on what you and your officers entered."
      />

      {data.accounts.length === 0 ? (
        <StartHere />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard to="/accounts" label="Accounts inventoried" value={data.accounts.length} />
            <StatCard
              to="/accounts?flag=ownership"
              label="Accounts with ownership problems"
              value={ownershipProblems}
              tone={ownershipProblems ? 'red' : 'green'}
            />
            <StatCard
              to="/accounts?flag=incoming_unconfirmed"
              label="Incoming leader access not confirmed"
              value={incomingUnconfirmed}
              tone={incomingUnconfirmed ? 'amber' : 'green'}
            />
            <StatCard
              to="/checklist?status=todo&priority=high"
              label="Open high-priority tasks"
              value={stats.openHigh}
              tone={stats.openHigh ? 'red' : 'green'}
            />
            <Card className="p-4 sm:col-span-2">
              <div className="text-sm text-slate-600">Checklist progress</div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-6 gap-y-1">
                <Link to="/checklist?status=done" className="text-3xl font-bold text-green-700 hover:underline">
                  {stats.done} <span className="text-base font-medium">done</span>
                </Link>
                <Link to="/checklist?status=todo" className="text-3xl font-bold text-slate-900 hover:underline">
                  {stats.outstanding} <span className="text-base font-medium">outstanding</span>
                </Link>
              </div>
              <div className="mt-3 h-2.5 rounded-full bg-slate-100" role="progressbar" aria-valuenow={stats.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
                <div className="h-2.5 rounded-full bg-indigo-600" style={{ width: `${stats.percent}%` }} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{stats.percent}% of checklist tasks verified by a person</div>
            </Card>
          </div>

          <section>
            <h2 className="mb-2 text-lg font-semibold">Next up</h2>
            <Card>
              {nextUp.length === 0 ? (
                <p className="px-4 py-3 text-sm text-slate-600">Every checklist task has been marked done by a person. Review the report before you sign off.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {nextUp.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 px-4 py-2.5 text-sm">
                      <Badge tone={t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'amber' : 'slate'}>{t.priority}</Badge>
                      <span className="flex-1">{t.title}</span>
                      {t.assignee && <span className="text-xs text-slate-500">{t.assignee}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-slate-100 px-4 py-2">
                <Link to="/checklist?status=todo" className="text-sm text-indigo-700 hover:underline">
                  Open the full checklist →
                </Link>
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  )
}
