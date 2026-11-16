import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AccountForm from '../components/AccountForm'
import FlagBadges from '../components/FlagBadges'
import { Button, Card, PageHeader, Select, inputClass, optionsFrom } from '../components/ui'
import { FLAG_FILTER_LABELS, accountFlags, isFlagFilter, matchesFlagFilter, type FlagFilter } from '../lib/flags'
import { useStore } from '../lib/store'
import { CATEGORIES, type Account, type Category } from '../types'

type CategoryFilter = 'all' | Category

export default function AccountsPage() {
  const { data } = useStore()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)

  const flagParam = params.get('flag')
  const flagFilter: FlagFilter = isFlagFilter(flagParam) ? flagParam : 'all'
  const catParam = params.get('category')
  const categoryFilter: CategoryFilter = CATEGORIES.includes(catParam as Category) ? (catParam as Category) : 'all'

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const rows = data.accounts
    .map((a) => ({ account: a, flags: accountFlags(a, data.accessEntries, data.tasks) }))
    .filter((r) => matchesFlagFilter(r.flags, flagFilter))
    .filter((r) => categoryFilter === 'all' || r.account.category === categoryFilter)

  const accessCount = (id: string) => data.accessEntries.filter((e) => e.accountId === id).length

  return (
    <div>
      <PageHeader
        title="Accounts"
        intro="Every account the club uses: email, files, social media, payments, and so on. Add each one, then open it to list who has access."
        actions={
          <Button variant="primary" onClick={() => setEditing('new')}>
            + Add account
          </Button>
        }
      />

      <div className="no-print mb-4 flex flex-wrap gap-3">
        <label className="text-sm">
          <span className="mr-2 text-slate-600">Show</span>
          <Select
            ariaLabel="Filter by flag"
            className={`${inputClass} inline-block w-auto`}
            value={flagFilter}
            onChange={(v) => setFilter('flag', v)}
            options={optionsFrom(FLAG_FILTER_LABELS)}
          />
        </label>
        <label className="text-sm">
          <span className="mr-2 text-slate-600">Category</span>
          <Select<CategoryFilter>
            ariaLabel="Filter by category"
            className={`${inputClass} inline-block w-auto`}
            value={categoryFilter}
            onChange={(v) => setFilter('category', v)}
            options={[{ value: 'all', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
          />
        </label>
        {(flagFilter !== 'all' || categoryFilter !== 'all') && (
          <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
            Clear filters
          </Button>
        )}
      </div>

      <Card className="sm:overflow-x-auto">
        {data.accounts.length === 0 ? (
          <div className="p-8 text-center text-slate-600">
            <p className="mb-3">No accounts yet.</p>
            <Button variant="primary" onClick={() => setEditing('new')}>
              Add your first account
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-slate-600">No accounts match these filters.</p>
        ) : (
          <>
          {/* Phones: stacked cards */}
          <ul className="divide-y divide-slate-100 sm:hidden">
            {rows.map(({ account: a, flags }) => (
              <li key={a.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/accounts/${a.id}`} className="font-medium text-indigo-700 hover:underline">
                    {a.serviceName}
                  </Link>
                  <Button variant="ghost" className="-mr-2 -mt-1 shrink-0" onClick={() => setEditing(a)}>
                    Edit
                  </Button>
                </div>
                {a.purpose && <p className="text-xs text-slate-500">{a.purpose}</p>}
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-slate-500">Category</dt>
                  <dd>{a.category}</dd>
                  <dt className="text-slate-500">Responsible</dt>
                  <dd>{a.responsibleOwner || <span className="text-slate-400">Not set</span>}</dd>
                  <dt className="text-slate-500">With access</dt>
                  <dd>{accessCount(a.id)}</dd>
                </dl>
                <div className="mt-2">
                  <FlagBadges flags={flags} />
                </div>
              </li>
            ))}
          </ul>
          {/* Larger screens: table */}
          <table className="hidden w-full text-sm sm:table">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-2 font-medium">Service</th>
                <th className="px-4 py-2 font-medium">Category</th>
                <th className="px-4 py-2 font-medium">Responsible</th>
                <th className="px-4 py-2 font-medium">People with access</th>
                <th className="px-4 py-2 font-medium">Flags</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ account: a, flags }) => (
                <tr key={a.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/accounts/${a.id}`)}>
                  <td className="px-4 py-3 font-medium">
                    <Link to={`/accounts/${a.id}`} className="text-indigo-700 hover:underline" onClick={(e) => e.stopPropagation()}>
                      {a.serviceName}
                    </Link>
                    {a.purpose && <div className="text-xs font-normal text-slate-500">{a.purpose}</div>}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{a.category}</td>
                  <td className="px-4 py-3">{a.responsibleOwner || <span className="text-slate-400">Not set</span>}</td>
                  <td className="px-4 py-3">{accessCount(a.id)}</td>
                  <td className="px-4 py-3">
                    <FlagBadges flags={flags} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation()
                        setEditing(a)
                      }}
                    >
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
      </Card>
      <p className="mt-2 text-xs text-slate-500">
        Showing {rows.length} of {data.accounts.length} accounts. Flags come from what you entered; ClubSec doesn't connect to or check these services.
      </p>

      {editing && (
        <AccountForm initial={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
    </div>
  )
}
