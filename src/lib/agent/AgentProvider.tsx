import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { LOCAL, useAuth } from '../auth'
import { looksLikeSecret, SECRET_WARNING } from '../data'
import { FLAG_LABELS, type FlagKey } from '../flags'
import { useStore } from '../store'
import { explainWithoutAI } from './apply'
import type { AgentEvent, AgentHistoryItem, AgentRequest, IntakeItem, Proposal } from './protocol'

export type ItemState = 'pending' | 'approved' | 'rejected' | 'failed'

export interface Turn {
  id: number
  label: string
  status: 'running' | 'done' | 'error'
  steps: Array<{ icon: string; text: string }>
  warnings: string[]
  answer?: { text: string; ai: boolean }
  proposals: Array<{ proposal: Proposal; state: ItemState; error?: string }>
  intake?: Array<{ item: IntakeItem; state: ItemState }>
  error?: string
}

/** Why the AI can't run yet, or 'ready'. */
export type AgentAccess = 'unconfigured' | 'signed-out' | 'local' | 'opt-in' | 'human-check' | 'ready'

export interface Agent {
  isOpen: boolean
  access: AgentAccess
  turns: Turn[]
  busy: boolean
  open(): void
  close(): void
  ask(question: string): void
  explain(accountId: string, flag: FlagKey): void
  suggestTasks(): void
  intake(notes: string): void
  updateTurn(id: number, fn: (t: Turn) => Turn): void
  clear(): void
}

const noop = () => {}
const AgentContext = createContext<Agent>({
  isOpen: false,
  access: 'unconfigured',
  turns: [],
  busy: false,
  open: noop,
  close: noop,
  ask: noop,
  explain: noop,
  suggestTasks: noop,
  intake: noop,
  updateTurn: noop,
  clear: noop,
})

/** At this width the panel docks beside the page; below it, it's a full-screen sheet. Matches Tailwind's `lg`. */
export const DOCKED_QUERY = '(min-width: 64rem)'

export const useAgent = () => useContext(AgentContext)

export const SUGGEST_TASKS_PROMPT =
  "Look at our accounts and checklist and suggest up to 3 extra tasks the checklist doesn't already cover. Propose them with propose_tasks."

/** Highlights an element the agent pointed at (elements carry data-guide="..."). */
function highlight(id: string) {
  const el = document.querySelector<HTMLElement>(`[data-guide="${id}"]`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add('genera-highlight')
  setTimeout(() => el.classList.remove('genera-highlight'), 4000)
}

export function AgentProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const store = useStore()
  const navigate = useNavigate()
  const [isOpen, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const nextId = useRef(1)

  const access: AgentAccess = !auth.configured
    ? 'unconfigured'
    : !auth.user
      ? 'signed-out'
      : store.workspace === LOCAL
        ? 'local'
        : !auth.profile?.ai_opt_in_at
          ? 'opt-in'
          : !auth.profile?.human_verified_at
            ? 'human-check'
            : 'ready'

  const updateTurn = useCallback((id: number, fn: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === id ? fn(t) : t))), [])

  const addTurn = useCallback((label: string, partial: Partial<Turn> = {}): number => {
    const id = nextId.current++
    setTurns((ts) => [...ts, { id, label, status: 'running', steps: [], warnings: [], proposals: [], ...partial }])
    return id
  }, [])

  const history = useCallback(
    (): AgentHistoryItem[] =>
      turns
        .filter((t) => t.answer?.ai && !t.label.startsWith('Explain') && !t.intake)
        .slice(-2)
        .flatMap((t) => [
          { role: 'user' as const, content: t.label },
          { role: 'assistant' as const, content: t.answer!.text },
        ]),
    [turns],
  )

  const run = useCallback(
    async (label: string, body: Omit<AgentRequest, 'clubId'>) => {
      const id = addTurn(label)
      setBusy(true)
      const onEvent = (e: AgentEvent) => {
        if (e.type === 'navigate') {
          navigate(e.route)
          if (!window.matchMedia(DOCKED_QUERY).matches) setOpen(false) // full-screen sheet: get out of the way
          if (e.highlight) setTimeout(() => highlight(e.highlight!), 450)
        }
        updateTurn(id, (t) => {
          switch (e.type) {
            case 'step':
              return { ...t, steps: [...t.steps, { icon: e.icon, text: e.text }] }
            case 'warning':
              return { ...t, warnings: [...t.warnings, e.text] }
            case 'navigate':
              return { ...t, steps: [...t.steps, { icon: '🧭', text: `Opened ${e.label}` }] }
            case 'proposal':
              return { ...t, proposals: [...t.proposals, { proposal: e.proposal, state: 'pending' }] }
            case 'intake':
              return { ...t, intake: e.items.map((item) => ({ item, state: 'pending' as const })) }
            case 'answer':
              return { ...t, answer: { text: e.text, ai: e.ai } }
            case 'error':
              return { ...t, status: 'error', error: e.text }
            case 'done':
              return { ...t, status: t.status === 'error' ? 'error' : 'done' }
          }
        })
      }
      try {
        const token = await auth.accessToken()
        const res = await fetch('/api/agent', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
          body: JSON.stringify({ ...body, clubId: store.workspace }),
        })
        if (!res.ok || !res.body) {
          const err = (await res.json().catch(() => ({}))) as { error?: string }
          if (err.error === 'HUMAN_CHECK_REQUIRED') await auth.refreshProfile()
          onEvent({ type: 'error', text: err.error === 'HUMAN_CHECK_REQUIRED' ? 'Please complete the human check first.' : (err.error ?? 'Genera AI is unavailable right now.') })
          onEvent({ type: 'done' })
          return
        }
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let nl: number
          while ((nl = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, nl).trim()
            buffer = buffer.slice(nl + 1)
            if (line) onEvent(JSON.parse(line) as AgentEvent)
          }
        }
      } catch {
        onEvent({ type: 'error', text: "Couldn't reach Genera. Check your connection and try again." })
        onEvent({ type: 'done' })
      } finally {
        setBusy(false)
      }
    },
    [addTurn, auth, navigate, store.workspace, updateTurn],
  )

  const value = useMemo<Agent>(
    () => ({
      isOpen,
      access,
      turns,
      busy,
      open: () => setOpen(true),
      close: () => setOpen(false),
      updateTurn,
      clear: () => setTurns([]),
      ask: (question) => {
        setOpen(true)
        const q = question.trim()
        if (!q || busy || access !== 'ready') return
        if (looksLikeSecret(q)) {
          addTurn(q, { status: 'error', error: SECRET_WARNING })
          return
        }
        void run(q, { mode: 'ask', message: q, history: history() })
      },
      suggestTasks: () => {
        setOpen(true)
        if (busy || access !== 'ready') return
        void run('Suggest extra tasks for our checklist', { mode: 'ask', message: SUGGEST_TASKS_PROMPT, history: [] })
      },
      explain: (accountId, flag) => {
        setOpen(true)
        const label = `Explain "${FLAG_LABELS[flag]}"`
        if (access !== 'ready' || busy) {
          // No AI available here: still explain, using the built-in text.
          addTurn(label, { status: 'done', answer: { text: explainWithoutAI(store.data, accountId, flag), ai: false } })
          return
        }
        void run(label, { mode: 'explain', accountId, flag })
      },
      intake: (notes) => {
        setOpen(true)
        if (busy || access !== 'ready') return
        // Strip secret-looking lines in the browser too, before anything is sent.
        const lines = notes.split('\n')
        const kept = lines.filter((l) => !looksLikeSecret(l))
        const removed = lines.length - kept.length
        void run('Smart Intake: read my handover notes', { mode: 'intake', notes: kept.join('\n') }).then(() => {
          if (removed) setTurns((ts) => ts.map((t, i) => (i === ts.length - 1 ? { ...t, steps: [{ icon: '🧹', text: `Removed ${removed} line(s) in your browser that looked like passwords` }, ...t.steps] } : t)))
        })
      },
    }),
    [isOpen, access, turns, busy, updateTurn, run, history, addTurn, store.data],
  )

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}
