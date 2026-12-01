import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AccessEntry, Account, ClubData, Task } from '../types.js'
import { LOCAL, useAuth, type Workspace } from './auth.js'
import { diffClubData, isEmptyDiff } from './cloud/rows.js'
import { applyClubDiff, loadClubData } from './cloud/supabaseData.js'
import { emptyData, sanitizeClubData } from './data.js'
import { syncTasks } from './rules.js'
import { clearRaw, loadRaw, saveRaw } from './storage.js'
import { supabase } from './supabase.js'
import { buildSampleData } from '../data/sampleClub.js'

/** Applied after every change: keeps the checklist in sync with the accounts and access map. */
function finalize(d: ClubData): ClubData {
  return syncTasks(d)
}

/** The data saved in this browser (the no-login demo workspace). */
export function loadLocalData(): ClubData {
  const res = sanitizeClubData(loadRaw())
  return res.ok ? finalize(res.data) : emptyData()
}

/**
 * local   – saved in this browser
 * loading – fetching a cloud club
 * saved / saving / error – cloud sync state
 */
export type SyncStatus = 'local' | 'loading' | 'saved' | 'saving' | 'error'

export interface Store {
  data: ClubData
  workspace: Workspace
  isCloud: boolean
  status: SyncStatus
  syncError: string | null
  retrySync(): void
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

/** Data always carries the workspace it belongs to, so it can never be saved into the wrong one. */
interface Owned {
  owner: Workspace
  data: ClubData
}

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: ClubData }) {
  const { workspace: authWorkspace } = useAuth()
  const workspace: Workspace = initial || !supabase ? LOCAL : authWorkspace
  const isCloud = workspace !== LOCAL

  const [state, setState] = useState<Owned>(() => ({
    owner: isCloud ? '' : LOCAL,
    data: initial ? finalize(initial) : isCloud ? emptyData() : loadLocalData(),
  }))
  const [status, setStatus] = useState<SyncStatus>(isCloud ? 'loading' : 'local')
  const [syncError, setSyncError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const stateRef = useRef(state)
  stateRef.current = state
  /** Last data known to match the database, for the open cloud club. */
  const synced = useRef<{ club: string; data: ClubData } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const inFlight = useRef(false)
  const again = useRef(false)

  // Switching workspace: load this browser's data, or fetch the cloud club.
  useEffect(() => {
    if (initial) return
    clearTimeout(timer.current)
    if (!isCloud) {
      synced.current = null
      setState({ owner: LOCAL, data: loadLocalData() })
      setStatus('local')
      setSyncError(null)
      return
    }
    let cancelled = false
    synced.current = null
    setStatus('loading')
    setSyncError(null)
    setState({ owner: '', data: emptyData() })
    loadClubData(supabase!, workspace)
      .then((fromDb) => {
        if (cancelled) return
        synced.current = { club: workspace, data: fromDb }
        // finalize() may add checklist tasks the database doesn't have yet; the save below writes them.
        setState({ owner: workspace, data: finalize(fromDb) })
        setStatus('saved')
      })
      .catch((e: Error) => {
        if (cancelled) return
        setStatus('error')
        setSyncError(`Couldn't load this club: ${e.message}`)
      })
    return () => {
      cancelled = true
    }
  }, [workspace, isCloud, initial, reloadKey])

  const flush = useCallback(async () => {
    const club = workspace
    const target = stateRef.current
    const base = synced.current
    if (!supabase || target.owner !== club || !base || base.club !== club) return
    if (inFlight.current) {
      again.current = true
      return
    }
    const diff = diffClubData(base.data, target.data)
    if (isEmptyDiff(diff)) {
      setStatus('saved')
      return
    }
    inFlight.current = true
    setStatus('saving')
    try {
      await applyClubDiff(supabase, club, diff)
      if (synced.current?.club === club) synced.current = { club, data: target.data }
      setSyncError(null)
      setStatus(stateRef.current.data === target.data ? 'saved' : 'saving')
    } catch (e) {
      setStatus('error')
      setSyncError(`Couldn't save to the cloud: ${(e as Error).message}`)
    } finally {
      inFlight.current = false
      if (again.current || (stateRef.current.owner === club && stateRef.current.data !== target.data)) {
        again.current = false
        timer.current = setTimeout(() => void flush(), 300)
      }
    }
  }, [workspace])

  // Save after every change, to the place the data belongs to.
  useEffect(() => {
    if (initial) return
    if (state.owner === LOCAL && !isCloud) {
      saveRaw(state.data)
      return
    }
    if (isCloud && state.owner === workspace && synced.current?.club === workspace) {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void flush(), 600)
    }
  }, [state, isCloud, workspace, flush, initial])

  // Try to save anything pending when the tab is hidden.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && void flush()
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [flush])

  const update = useCallback(
    (fn: (d: ClubData) => ClubData) =>
      setState((s) => (s.owner === (initial ? LOCAL : workspace) || initial ? { ...s, data: finalize(fn(s.data)) } : s)),
    [workspace, initial],
  )

  const store = useMemo<Store>(
    () => ({
      data: state.data,
      workspace,
      isCloud,
      status,
      syncError,
      retrySync: () => {
        if (synced.current) void flush()
        else setReloadKey((k) => k + 1)
      },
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
      // In a cloud club the demo/import/reset replace the club's contents but keep its name.
      loadDemo: () => update((d) => (isCloud ? { ...buildSampleData(), clubName: d.clubName } : buildSampleData())),
      resetAll: () => {
        if (isCloud) return update((d) => ({ ...emptyData(), clubName: d.clubName }))
        clearRaw()
        setState({ owner: LOCAL, data: emptyData() })
      },
      replaceAll: (next) => update((d) => (isCloud ? { ...next, clubName: next.clubName || d.clubName } : next)),
    }),
    [state.data, workspace, isCloud, status, syncError, flush, update],
  )

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore must be used inside StoreProvider')
  return s
}
