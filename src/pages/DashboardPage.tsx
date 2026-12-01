import { Link, useNavigate } from 'react-router-dom'
import { CreateClubCard } from '../components/ClubCloud'
import StatCard from '../components/StatCard'
import { LOCAL, useAuth } from '../lib/auth'
import { Badge, Button, Card, PageHeader } from '../components/ui'
import { accountFlags, matchesFlagFilter } from '../lib/flags'
import { useStore } from '../lib/store'
import { sortTasks, taskStats } from '../lib/tasks'

function StartHere() {
  const { loadDemo } = useStore()
  const navigate = useNavigate()
  const steps = [
    ['List your club accounts', 'Email, shared drives, social media, website, payment apps, chat servers… anything the club logs in to.'],
    ['Write down who has access', 'For each account, list every person or role who can log in, including former officers.'],
    ['Work through the checklist', 'Genera turns gaps into tasks. Mark each one done only after a person confirms it, and note how.'],
    ['Print the handover report', 'Save it as a PDF and keep it with your club records.'],
  ]
  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">Start here</h2>
      <p className="mt-1 text-sm text-soft">
        Genera helps an incoming leader find out who controls the club's accounts and hand them over properly. It takes about 30 minutes.
      </p>
      <ol className="mt-4 space-y-3">
        {steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-ink">{i + 1}</span>
            <div>
              <div className="font-medium">{title}</div>
              <div className="text-sm text-soft">{body}</div>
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
    </Card>
  )
}

/** Signed in but working in the browser-only demo: offer to move to the cloud. */
function CloudPrompt() {
  const auth = useAuth()
  if (!auth.user || auth.workspace !== LOCAL) return null
  if (auth.clubs.length === 0) return <CreateClubCard />
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
      <span className="text-soft">You're viewing the demo saved in this browser.</span>
      <Button variant="primary" onClick={() => auth.setWorkspace(auth.clubs[0].id)}>
        Open {auth.clubs[0].name}
      </Button>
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

      <CloudPrompt />

      {data.accounts.length === 0 ? (
        <StartHere />
      ) : (
        <>
          <div className="grid gap-4 @min-[640px]:grid-cols-2 @min-[1280px]:grid-cols-4">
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
          </div>

          <div className="grid items-start gap-6 @min-[1280px]:grid-cols-2">
            <Card className="p-5">
            <div className="text-sm text-soft">Checklist progress</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <Link to="/checklist?status=done" className="text-3xl font-bold text-ok hover:underline">
                {stats.done} <span className="text-base font-medium">done</span>
              </Link>
              <Link to="/checklist?status=todo" className="text-3xl font-bold text-fg hover:underline">
                {stats.outstanding} <span className="text-base font-medium">outstanding</span>
              </Link>
            </div>
            <div className="mt-3 h-2.5 rounded-full bg-raised" role="progressbar" aria-valuenow={stats.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
              <div className="h-2.5 rounded-full bg-accent" style={{ width: `${stats.percent}%` }} />
            </div>
            <div className="mt-1 text-sm text-muted">{stats.percent}% of checklist tasks verified by a person</div>
          </Card>
          <section>
            <h2 className="mb-2 text-lg font-semibold">Next up</h2>
            <Card>
              {nextUp.length === 0 ? (
                <p className="px-4 py-3 text-sm text-soft">Every checklist task has been marked done by a person. Review the report before you sign off.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {nextUp.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 px-4 py-2.5 text-sm">
                      <Badge tone={t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'amber' : 'slate'}>{t.priority}</Badge>
                      <span className="flex-1">{t.title}</span>
                      {t.assignee && <span className="text-sm text-muted">{t.assignee}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-line px-4 py-2">
                <Link to="/checklist?status=todo" className="text-sm text-accent hover:underline">
                  Open the full checklist →
                </Link>
              </div>
            </Card>
          </section>
          </div>
        </>
      )}
    </div>
  )
}
