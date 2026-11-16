import type { ReactNode } from 'react'
import { Button } from '../components/ui'
import { today } from '../lib/data'
import { FLAG_LABELS, accountFlags } from '../lib/flags'
import { useStore } from '../lib/store'
import { sortTasks, taskStats } from '../lib/tasks'
import { DECISION_LABELS, INCOMING_LABELS, OWNERSHIP_LABELS, RECOVERY_LABELS, TASK_CATEGORIES } from '../types'

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 border-b border-slate-300 pb-1 text-lg font-semibold">
        {n}. {title}
      </h2>
      {children}
    </section>
  )
}

const th = 'border-b border-slate-300 px-2 py-1.5 text-left font-semibold'
const td = 'border-b border-slate-200 px-2 py-1.5 align-top'

export default function ReportPage() {
  const { data } = useStore()
  const stats = taskStats(data.tasks)
  const accountName = (id: string) => data.accounts.find((a) => a.id === id)?.serviceName ?? ''
  const withFlags = data.accounts.map((a) => ({ a, flags: accountFlags(a, data.accessEntries, data.tasks) }))
  const gaps = withFlags.filter((x) => x.flags.length > 0)
  const done = data.tasks
    .filter((t) => t.status === 'done')
    .sort((x, y) => x.completedDate.localeCompare(y.completedDate))
  const remaining = sortTasks(data.tasks.filter((t) => t.status === 'todo'))

  return (
    <div className="mx-auto max-w-4xl text-sm">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-slate-600">This page is formatted for printing. In the print window, choose "Save as PDF" to keep a copy.</p>
        <Button variant="primary" onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
      </div>

      <article className="rounded-lg border border-slate-200 bg-white p-6 print:border-0 print:p-0">
        <header>
          <h1 className="text-2xl font-bold">{data.clubName || 'Club'} – Account handover report</h1>
          <p className="text-slate-600">Generated {today()} with ClubSec</p>
          <p className="mt-3 rounded-md border border-slate-300 bg-slate-50 p-3 text-xs text-slate-700">
            This report lists what club officers entered and confirmed in ClubSec. "Done" means a person marked the task complete and
            wrote how they checked it. ClubSec did not log in to, test, or change any of these accounts. ClubSec never stores passwords
            or recovery codes.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Accounts', data.accounts.length],
              ['Accounts with gaps', gaps.length],
              ['Tasks done', `${stats.done} of ${stats.total}`],
              ['High-priority open', stats.openHigh],
            ].map(([k, v]) => (
              <div key={k} className="rounded-md border border-slate-200 p-2">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="text-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </header>

        <Section n={1} title="Account inventory">
          {data.accounts.length === 0 ? (
            <p className="text-slate-600">No accounts recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className={th}>Service</th>
                    <th className={th}>Responsible</th>
                    <th className={th}>Ownership</th>
                    <th className={th}>Incoming access</th>
                    <th className={th}>Recovery contact</th>
                    <th className={th}>People with access</th>
                  </tr>
                </thead>
                <tbody>
                  {data.accounts.map((a) => (
                    <tr key={a.id}>
                      <td className={td}>
                        <div className="font-medium">{a.serviceName}</div>
                        <div className="text-slate-500">{a.category}</div>
                        {a.purpose && <div className="text-slate-500">{a.purpose}</div>}
                      </td>
                      <td className={td}>{a.responsibleOwner || '—'}</td>
                      <td className={td}>{OWNERSHIP_LABELS[a.ownershipStatus]}</td>
                      <td className={td}>{INCOMING_LABELS[a.incomingAccess]}</td>
                      <td className={td}>{RECOVERY_LABELS[a.recoveryStatus]}</td>
                      <td className={td}>
                        <ul>
                          {data.accessEntries
                            .filter((e) => e.accountId === a.id)
                            .map((e) => (
                              <li key={e.id}>
                                {e.personOrRole}
                                <span className="text-slate-500">
                                  {' '}
                                  ({e.officerStatus === 'former' ? 'former' : 'current'}, {e.accessReviewed ? 'reviewed' : 'not reviewed'},{' '}
                                  {DECISION_LABELS[e.decision].toLowerCase()})
                                </span>
                              </li>
                            ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section n={2} title="Gaps still flagged">
          {gaps.length === 0 ? (
            <p className="text-slate-600">No gaps are flagged based on the information entered.</p>
          ) : (
            <ul className="space-y-1">
              {gaps.map(({ a, flags }) => (
                <li key={a.id} className="break-inside-avoid">
                  <span className="font-medium">{a.serviceName}:</span> {flags.map((f) => FLAG_LABELS[f]).join('; ')}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section n={3} title="Completed and verified tasks">
          {done.length === 0 ? (
            <p className="text-slate-600">No tasks have been marked done yet.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Task</th>
                  <th className={th}>Checked by</th>
                  <th className={th}>How it was confirmed</th>
                </tr>
              </thead>
              <tbody>
                {done.map((t) => (
                  <tr key={t.id}>
                    <td className={`${td} whitespace-nowrap`}>{t.completedDate || '—'}</td>
                    <td className={td}>{t.title}</td>
                    <td className={td}>{t.assignee || 'Not recorded'}</td>
                    <td className={td}>{t.verificationNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section n={4} title="Remaining work">
          {remaining.length === 0 ? (
            <p className="text-slate-600">No open tasks.</p>
          ) : (
            TASK_CATEGORIES.map((c) => {
              const list = remaining.filter((t) => t.category === c)
              if (list.length === 0) return null
              return (
                <div key={c} className="mb-4">
                  <h3 className="mb-1 font-semibold">{c}</h3>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className={`${th} w-20`}>Priority</th>
                        <th className={th}>Task</th>
                        <th className={th}>Account</th>
                        <th className={th}>Assigned to</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((t) => (
                        <tr key={t.id}>
                          <td className={`${td} capitalize`}>{t.priority}</td>
                          <td className={td}>{t.title}</td>
                          <td className={td}>{accountName(t.accountId) || '—'}</td>
                          <td className={td}>{t.assignee || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })
          )}
        </Section>

        <section className="mt-10 grid grid-cols-1 gap-8 break-inside-avoid sm:grid-cols-2 print:grid-cols-2">
          {['Outgoing officer', 'Incoming officer'].map((who) => (
            <div key={who}>
              <div className="h-10 border-b border-slate-400" />
              <div className="mt-1 text-xs text-slate-600">{who} – name, signature, date</div>
            </div>
          ))}
        </section>
      </article>
    </div>
  )
}
