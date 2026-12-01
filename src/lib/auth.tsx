import type { Session, User } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getPref, sessionStore, setPref } from './storage.js'
import { supabase } from './supabase.js'

export interface ClubSummary {
  id: string
  name: string
  role: 'owner' | 'officer'
}

export interface Profile {
  email: string
  human_verified_at: string | null
  ai_opt_in_at: string | null
}

/** 'local' = this browser only (the demo); otherwise a cloud club id. */
export type Workspace = string
export const LOCAL: Workspace = 'local'

const WORKSPACE_PREF = 'genera.workspace.v1'
const HUMAN_TOKEN_PREF = 'genera.humanToken'

export interface Auth {
  configured: boolean
  ready: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  clubs: ClubSummary[]
  workspace: Workspace
  notice: string | null
  setWorkspace(w: Workspace): void
  dismissNotice(): void
  refreshClubs(): Promise<ClubSummary[]>
  refreshProfile(): Promise<void>
  signInWithGoogle(): Promise<void>
  signOut(): Promise<void>
  createClub(name: string): Promise<string>
  optIntoAi(): Promise<void>
  verifyHuman(token: string): Promise<{ ok: boolean; error?: string }>
  /** Saved before the Google redirect, checked once the officer is back. */
  rememberHumanToken(token: string): void
  accessToken(): Promise<string | null>
}

const noop = async () => {}
const LOCAL_ONLY: Auth = {
  configured: false,
  ready: true,
  session: null,
  user: null,
  profile: null,
  clubs: [],
  workspace: LOCAL,
  notice: null,
  setWorkspace: () => {},
  dismissNotice: () => {},
  refreshClubs: async () => [],
  refreshProfile: noop,
  signInWithGoogle: noop,
  signOut: noop,
  createClub: async () => {
    throw new Error('Cloud sign-in is not configured.')
  },
  optIntoAi: noop,
  verifyHuman: async () => ({ ok: false, error: 'Cloud sign-in is not configured.' }),
  rememberHumanToken: () => {},
  accessToken: async () => null,
}

const AuthContext = createContext<Auth>(LOCAL_ONLY)

export function useAuth(): Auth {
  return useContext(AuthContext)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  if (!supabase) return <AuthContext.Provider value={LOCAL_ONLY}>{children}</AuthContext.Provider>
  return <CloudAuthProvider>{children}</CloudAuthProvider>
}

function CloudAuthProvider({ children }: { children: ReactNode }) {
  const sb = supabase!
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [clubs, setClubs] = useState<ClubSummary[]>([])
  const [workspace, setWorkspaceState] = useState<Workspace>(LOCAL)
  const [notice, setNotice] = useState<string | null>(null)
  const user = session?.user ?? null

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setReady(true)
    })
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [sb])

  const setWorkspace = useCallback((w: Workspace) => {
    setWorkspaceState(w)
    setPref(WORKSPACE_PREF, w)
  }, [])

  const refreshClubs = useCallback(async (): Promise<ClubSummary[]> => {
    if (!user) return []
    const { data, error } = await sb.from('club_members').select('role, clubs(id, name)').eq('user_id', user.id)
    if (error) throw new Error(error.message)
    const list = (data as unknown as Array<{ role: ClubSummary['role']; clubs: { id: string; name: string } | null }>)
      .filter((r) => r.clubs)
      .map((r) => ({ id: r.clubs!.id, name: r.clubs!.name || 'Untitled club', role: r.role }))
      .sort((a, b) => a.name.localeCompare(b.name))
    setClubs(list)
    return list
  }, [sb, user])

  const refreshProfile = useCallback(async () => {
    if (!user) return setProfile(null)
    const { data } = await sb.from('profiles').select('email, human_verified_at, ai_opt_in_at').eq('user_id', user.id).maybeSingle()
    setProfile((data as Profile | null) ?? { email: user.email ?? '', human_verified_at: null, ai_opt_in_at: null })
  }, [sb, user])

  const accessToken = useCallback(async () => (await sb.auth.getSession()).data.session?.access_token ?? null, [sb])

  const verifyHuman = useCallback(
    async (token: string) => {
      const bearer = await accessToken()
      if (!bearer) return { ok: false, error: 'Please sign in first.' }
      try {
        const res = await fetch('/api/verify-human', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${bearer}` },
          body: JSON.stringify({ token }),
        })
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        if (!res.ok) return { ok: false, error: body.error ?? 'The human check failed. Please try again.' }
        await refreshProfile()
        return { ok: true }
      } catch {
        return { ok: false, error: "Couldn't reach Genera. Check your connection and try again." }
      }
    },
    [accessToken, refreshProfile],
  )

  // When someone signs in: join any clubs that invited them, load clubs + profile, pick a workspace.
  useEffect(() => {
    if (!user) {
      setClubs([])
      setProfile(null)
      setWorkspaceState(LOCAL)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const { data: joined } = await sb.rpc('accept_my_invites')
        const list = await refreshClubs()
        await refreshProfile()
        if (cancelled) return
        if (typeof joined === 'number' && joined > 0) setNotice(`You've been added to ${joined === 1 ? 'a club' : `${joined} clubs`} you were invited to.`)
        const saved = getPref(WORKSPACE_PREF)
        setWorkspaceState(saved === LOCAL ? LOCAL : list.find((c) => c.id === saved)?.id ?? list[0]?.id ?? LOCAL)
        const pending = getPref(HUMAN_TOKEN_PREF, sessionStore())
        if (pending) {
          setPref(HUMAN_TOKEN_PREF, null, sessionStore())
          await verifyHuman(pending)
        }
      } catch (e) {
        if (!cancelled) setNotice(`Couldn't load your clubs: ${(e as Error).message}`)
      } finally {
        if (!cancelled) setReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const value = useMemo<Auth>(
    () => ({
      configured: true,
      ready,
      session,
      user,
      profile,
      clubs,
      workspace,
      notice,
      setWorkspace,
      dismissNotice: () => setNotice(null),
      refreshClubs,
      refreshProfile,
      accessToken,
      verifyHuman,
      signInWithGoogle: async () => {
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } })
        if (error) throw new Error(error.message)
      },
      signOut: async () => {
        await sb.auth.signOut()
        setWorkspace(LOCAL)
      },
      createClub: async (name: string) => {
        const { data, error } = await sb.rpc('create_club', { p_name: name })
        if (error) throw new Error(error.message)
        await refreshClubs()
        return data as string
      },
      optIntoAi: async () => {
        if (!user) return
        const { error } = await sb.from('profiles').update({ ai_opt_in_at: new Date().toISOString() }).eq('user_id', user.id)
        if (error) throw new Error(error.message)
        await refreshProfile()
      },
      rememberHumanToken: (token: string) => setPref(HUMAN_TOKEN_PREF, token, sessionStore()),
    }),
    [sb, ready, session, user, profile, clubs, workspace, notice, setWorkspace, refreshClubs, refreshProfile, accessToken, verifyHuman],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
