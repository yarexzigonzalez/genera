import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AccessEntry, Account, ClubData, Task } from '../types'
import { emptyData, sanitizeClubData } from './data'
import { syncTasks } from './rules'
import { clearRaw, loadRaw, saveRaw } from './storage'
import { buildSampleData } from '../data/sampleClub'

/** Applied after every change: keeps the checklist in sync with the accounts and access map. */
function finalize(d: ClubData): ClubData {
  return syncTasks(d)
}

function initialData(): ClubData {
  const res = sanitizeClubData(loadRaw())
  return res.ok ? finalize(res.data) : emptyData()
}

export interface Store {
  data: ClubData
  setClubName(name: string): void
  saveAccount(a: Account): void
  deleteAccount(id: string): void
  saveAccess(e: AccessEntry): void
  deleteAccess(id: string): void
  saveTask(t: Task): void
  deleteTask(id: string): void
  loadDemo(): void
  resetAll(): void
  replaceAll(d: ClubData): void
}

const StoreContext = createContext<Store | null>(null)

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: ClubData }) {
  const [data, setData] = useState<ClubData>(() => (initial ? finalize(initial) : initialData()))

  useEffect(() => {
    saveRaw(data)
  }, [data])

  const update = useCallback((fn: (d: ClubData) => ClubData) => setData((d) => finalize(fn(d))), [])

  const store = useMemo<Store>(
    () => ({
      data,
      setClubName: (clubName) => update((d) => ({ ...d, clubName })),
      saveAccount: (a) => update((d) => ({ ...d, accounts: upsert(d.accounts, a) })),
      deleteAccount: (id) =>
        update((d) => ({
          ...d,
          accounts: d.accounts.filter((a) => a.id !== id),
          accessEntries: d.accessEntries.filter((e) => e.accountId !== id),
        })),
      saveAccess: (e) => update((d) => ({ ...d, accessEntries: upsert(d.accessEntries, e) })),
      deleteAccess: (id) => update((d) => ({ ...d, accessEntries: d.accessEntries.filter((e) => e.id !== id) })),
      saveTask: (t) => update((d) => ({ ...d, tasks: upsert(d.tasks, t) })),
      deleteTask: (id) => update((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) })),
      loadDemo: () => update(() => buildSampleData()),
      resetAll: () => {
        clearRaw()
        setData(emptyData())
      },
      replaceAll: (next) => update(() => next),
    }),
    [data, update],
  )

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore must be used inside StoreProvider')
  return s
}
