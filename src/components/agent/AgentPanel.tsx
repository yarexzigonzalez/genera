import { Component, Fragment, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { applyProposal, intakeChanges } from '../../lib/agent/apply'
import { DOCKED_QUERY, useAgent, type Turn } from '../../lib/agent/AgentProvider'
import { parseMarkdown, type Span } from '../../lib/agent/markdown'
import { LIMITS, type Proposal } from '../../lib/agent/protocol'
import { looksLikeSecret, newId } from '../../lib/data'
import { useStore } from '../../lib/store'
import { PRIORITY_LABELS } from '../../types'
import Turnstile from '../Turnstile'
import { Badge, Button, inputClass } from '../ui'

/** Renders the model's markdown as clean text: short paragraphs, lists, bold. React escapes everything. */
export function RichText({ text }: { text: string }) {
  const spans = (list: Span[]) =>
    list.map((s, i) => {
      let node: ReactNode = s.text
      if (s.code) node = <code className="rounded bg-ink/60 px-1 text-[0.92em]">{node}</code>
      if (s.italic) node = <em>{node}</em>
      if (s.bold) node = <strong className="font-semibold text-fg">{node}</strong>
      return <Fragment key={i}>{node}</Fragment>
    })
  return (
    <div className="space-y-2 leading-relaxed">
      {parseMarkdown(text).map((b, i) => {
        if (b.kind === 'heading') return <p key={i} className="pt-1 font-semibold text-fg">{spans(b.spans)}</p>
        if (b.kind === 'p') return <p key={i}>{spans(b.spans)}</p>
        const items = b.items.map((it, j) => <li key={j}>{spans(it)}</li>)
        return b.kind === 'ol' ? (
          <ol key={i} className="list-decimal space-y-1 pl-5">{items}</ol>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-5">{items}</ul>
        )
      })}
    </div>
  )
}

function ProposalCard({ turn, index }: { turn: Turn; index: number }) {
  const { proposal, state, error } = turn.proposals[index]
  const store = useStore()
  const agent = useAgent()
  const set = (s: 'approved' | 'rejected' | 'failed', err?: string) =>
    agent.updateTurn(turn.id, (t) => ({ ...t, proposals: t.proposals.map((p, i) => (i === index ? { ...p, state: s, error: err } : p)) }))

  function approve() {
    const res = applyProposal(store.data, proposal, () => newId('task'))
    if (!res.ok) return set('failed', res.error)
    if (res.change.kind === 'task') store.saveTask(res.change.task)
    if (res.change.kind === 'access') store.saveAccess(res.change.entry)
    if (res.change.kind === 'account') store.saveAccount(res.change.account)
    set('approved')
  }

  const title = proposalTitle(proposal)
  return (
    <div className="rounded-lg border border-accent/40 bg-brand/40 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone="indigo">{proposal.kind === 'task' ? 'Suggested task' : proposal.kind === 'access' ? 'Suggested access change' : 'Suggested account update'}</Badge>
        {proposal.kind === 'task' && <Badge tone={proposal.priority === 'high' ? 'red' : proposal.priority === 'medium' ? 'amber' : 'slate'}>{PRIORITY_LABELS[proposal.priority]}</Badge>}
      </div>
      <p className="mt-2 font-medium">{title}</p>
      {proposal.reason && <p className="mt-1 text-sm text-soft">Why: {proposal.reason}</p>}
      <div className="mt-3 flex items-center gap-2">
        {state === 'pending' ? (
          <>
            <Button variant="primary" onClick={approve}>
              Approve
            </Button>
            <Button onClick={() => set('rejected')}>Reject</Button>
          </>
        ) : (
          <span className={`text-sm ${state === 'approved' ? 'text-ok' : state === 'failed' ? 'text-danger' : 'text-muted'}`}>
            {state === 'approved' ? '✓ Approved — added with a "Suggested by Genera" badge' : state === 'rejected' ? 'Rejected' : `Couldn't apply: ${error}`}
          </span>
        )}
      </div>
    </div>
  )
}

function proposalTitle(p: Proposal): string {
  if (p.kind === 'task') return p.title
  return p.summary
}

function IntakeCard({ turn, index }: { turn: Turn; index: number }) {
  const { item, state } = turn.intake![index]
  const store = useStore()
  const agent = useAgent()
  const preview = intakeChanges(store.data, item, (p) => p)
  const set = (s: 'approved' | 'rejected') => agent.updateTurn(turn.id, (t) => ({ ...t, intake: t.intake!.map((x, i) => (i === index ? { ...x, state: s } : x)) }))

  function approve() {
    const changes = intakeChanges(store.data, item, (prefix) => newId(prefix))
    if (changes.account) store.saveAccount(changes.account)
    changes.entries.forEach((e) => store.saveAccess(e))
    set('approved')
  }

  const nothingNew = !preview.account && preview.entries.length === 0
  return (
    <div className="rounded-lg border border-line-strong bg-raised/60 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={item.match ? 'slate' : 'green'}>{item.match ? `Already have: ${item.match.serviceName}` : 'New account'}</Badge>
        <span className="font-medium">{item.serviceName}</span>
      </div>
      {!item.match && (
        <ul className="mt-2 space-y-0.5 text-soft">
          <li>+ {item.category}{item.purpose ? ` · ${item.purpose}` : ''}</li>
          {item.responsibleOwner && <li>+ Responsible: {item.responsibleOwner}</li>}
          <li>+ Owner: {item.ownershipStatus.replace('_', ' ')} · New leader logged in: {item.incomingAccess} · Recovery: {item.recoveryStatus.replace('_', ' ')}</li>
        </ul>
      )}
      {preview.entries.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-soft">
          {preview.entries.map((e, i) => (
            <li key={i}>
              + {e.personOrRole} ({e.officerStatus})
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center gap-2">
        {nothingNew ? (
          <span className="text-muted">Nothing new to add.</span>
        ) : state === 'pending' ? (
          <>
            <Button variant="primary" onClick={approve}>
              Approve
            </Button>
            <Button onClick={() => set('rejected')}>Skip</Button>
          </>
        ) : (
          <span className={state === 'approved' ? 'text-ok' : 'text-muted'}>{state === 'approved' ? '✓ Added' : 'Skipped'}</span>
        )}
      </div>
    </div>
  )
}

function TurnView({ turn }: { turn: Turn }) {
  return (
    <div className="space-y-3">
      <p className="ml-auto max-w-[85%] rounded-lg bg-brand px-3 py-2 text-soft">{turn.label}</p>
      {turn.steps.length > 0 && (
        <ul className="space-y-1 text-sm text-muted" aria-label="What Genera did">
          {turn.steps.map((s, i) => (
            <li key={i}>
              <span aria-hidden="true">{s.icon}</span> {s.text}
            </li>
          ))}
          {turn.status === 'running' && <li className="animate-pulse">…</li>}
        </ul>
      )}
      {turn.status === 'running' && turn.steps.length === 0 && <p className="animate-pulse text-sm text-muted">Genera is thinking…</p>}
      {turn.warnings.map((w, i) => (
        <p key={i} className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-warn">
          {w}
        </p>
      ))}
      {turn.answer && (
        <div className="rounded-lg border border-line bg-surface px-3 py-2">
          <RichText text={turn.answer.text} />
          <p className="mt-2 text-sm text-muted">
            {turn.answer.ai ? 'AI-generated – double-check before acting.' : 'Built-in guidance (no AI was used).'}
          </p>
        </div>
      )}
      {turn.proposals.map((_, i) => (
        <ProposalCard key={i} turn={turn} index={i} />
      ))}
      {turn.intake?.map((_, i) => (
        <IntakeCard key={i} turn={turn} index={i} />
      ))}
      {turn.error && <p className="text-sm text-danger">{turn.error}</p>}
    </div>
  )
}

/** What to show before the AI can be used: sign in, open a cloud club, opt in, human check. */
function Gate() {
  const agent = useAgent()
  const auth = useAuth()
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (agent.access === 'unconfigured')
    return <p className="text-soft">The Genera AI agent isn't set up on this copy of the site. Everything else works as normal.</p>
  if (agent.access === 'signed-out')
    return (
      <div className="space-y-3 text-soft">
        <p>Sign in with Google to use the Genera AI agent. It can look up your club's accounts, explain gaps, and suggest tasks for you to approve.</p>
        <Link to="/signin" onClick={agent.close} className="inline-block rounded-lg bg-accent px-4 py-2 font-semibold text-ink hover:bg-accent-hi">
          Sign in
        </Link>
        <p className="text-sm text-muted">Tip: "Explain" on a flag still works without signing in, using built-in guidance.</p>
      </div>
    )
  if (agent.access === 'local')
    return (
      <div className="space-y-3 text-soft">
        <p>The agent works on cloud clubs. You're viewing the demo saved in this browser.</p>
        {auth.clubs[0] ? (
          <Button variant="primary" onClick={() => auth.setWorkspace(auth.clubs[0].id)}>
            Open {auth.clubs[0].name}
          </Button>
        ) : (
          <Link to="/data" onClick={agent.close} className="inline-block rounded-lg bg-accent px-4 py-2 font-semibold text-ink hover:bg-accent-hi">
            Create a cloud club
          </Link>
        )}
      </div>
    )
  if (agent.access === 'opt-in')
    return (
      <div className="space-y-3 text-soft">
        <p className="font-semibold text-fg">Turn on Genera AI</p>
        <p>When you ask Genera something, the club information it looks up (account names, who has access, statuses, and notes) is sent to <strong>Groq</strong>, our AI provider, to write the answer.</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Genera never stores passwords, and anything that looks like one is removed before sending.</li>
          <li>The AI can only suggest changes. Nothing changes until an officer clicks Approve.</li>
          <li>It can't mark tasks done or delete anything.</li>
        </ul>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-accent" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          I understand club data I ask about is sent to Groq.
        </label>
        <Button
          variant="primary"
          disabled={!agree || busy}
          onClick={async () => {
            setBusy(true)
            try {
              await auth.optIntoAi()
            } catch (e) {
              setError((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          Turn on Genera AI
        </Button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    )
  if (agent.access === 'human-check')
    return (
      <div className="space-y-3 text-soft">
        <p>One quick check that you're a person, then you're set.</p>
        <Turnstile
          onToken={async (token) => {
            setError('')
            const res = await auth.verifyHuman(token)
            if (!res.ok) setError(res.error ?? 'Please try again.')
          }}
        />
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    )
  return null
}

const QUICK = ['What should I fix first?', 'Which accounts depend on former officers?', 'How do I invite another officer?']

/** True when the panel sits beside the page (desktop), false when it's a full-screen sheet. */
function useDocked() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DOCKED_QUERY)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(DOCKED_QUERY).matches,
    () => true,
  )
}

export default function AgentPanel() {
  const agent = useAgent()
  const [text, setText] = useState('')
  const [intakeMode, setIntakeMode] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const docked = useDocked()
  const { isOpen } = agent
  // Keep the content until the closing slide finishes, then unmount it.
  const [shown, setShown] = useState(isOpen)
  const ready = agent.access === 'ready'
  const secretWarning = looksLikeSecret(text)

  useEffect(() => {
    // Scroll only the panel, never the page behind it.
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [agent.turns, shown])
  useEffect(() => {
    if (isOpen) {
      setShown(true)
      return
    }
    const t = setTimeout(() => setShown(false), 300)
    return () => clearTimeout(t)
  }, [isOpen])
  useEffect(() => {
    if (isOpen && shown) closeButton.current?.focus({ preventScroll: true })
  }, [isOpen, shown])
  // After closing, hand focus back to the button that opens the panel.
  const wasOpen = useRef(isOpen)
  useEffect(() => {
    if (wasOpen.current && !isOpen) document.querySelector<HTMLElement>('[data-guide="ask-genera"]')?.focus({ preventScroll: true })
    wasOpen.current = isOpen
  }, [isOpen])
  // As a full-screen sheet, the page behind can't scroll or take focus.
  useEffect(() => {
    if (!isOpen || docked) return
    const shell = document.getElementById('app-shell')
    shell?.setAttribute('inert', '')
    document.body.style.overflow = 'hidden'
    return () => {
      shell?.removeAttribute('inert')
      document.body.style.overflow = ''
    }
  }, [isOpen, docked])
  useEffect(() => {
    if (!agent.isOpen) return
    const esc = (e: KeyboardEvent) => {
      // Let an open pop-up handle Escape first.
      if (e.key === 'Escape' && !document.querySelector('div[role="dialog"][aria-modal="true"]')) agent.close()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [agent])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim() || agent.busy) return
    if (intakeMode) agent.intake(text)
    else agent.ask(text)
    setText('')
    setIntakeMode(false)
  }

  return (
    <aside
      role={docked ? 'complementary' : 'dialog'}
      aria-modal={docked ? undefined : true}
      aria-label="Ask Genera"
      inert={!isOpen}
      className={`no-print fixed inset-0 z-50 flex flex-col border-line bg-ink transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none lg:left-auto lg:z-40 lg:w-[var(--panel-w)] lg:border-l ${
        isOpen ? 'visible' : 'invisible translate-y-full lg:translate-x-full lg:translate-y-0'
      }`}
    >
      {shown && (<>
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">✨ Ask Genera</span>
          <Badge tone="indigo">AI agent</Badge>
        </div>
        <div className="flex items-center gap-1">
          {agent.turns.length > 0 && (
            <Button variant="ghost" onClick={agent.clear} disabled={agent.busy}>
              Clear
            </Button>
          )}
          <button
            ref={closeButton}
            type="button"
            onClick={agent.close}
            aria-label="Close Ask Genera"
            className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-3 text-soft hover:bg-raised hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span aria-hidden="true" className="text-xl leading-none">×</span>
            <span className="lg:hidden">Close</span>
          </button>
        </div>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4">
        {agent.turns.length === 0 && (
          <p className="text-soft">
            Genera looks up your club's accounts and checklist, explains what needs attention, and suggests changes for you to approve. It never marks tasks done or deletes anything.
          </p>
        )}
        {agent.turns.map((t) => (
          <TurnView key={t.id} turn={t} />
        ))}
        {!ready && <Gate />}
      </div>

      {ready && (
        <form onSubmit={submit} className="space-y-2 border-t border-line p-3">
          {!intakeMode && agent.turns.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button key={q} type="button" onClick={() => agent.ask(q)} className="rounded-full border border-line-strong px-3 py-1 text-sm text-soft hover:bg-raised">
                  {q}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={agent.suggestTasks} disabled={agent.busy} className="rounded-full border border-line-strong px-3 py-1 text-sm text-accent hover:bg-raised">
              💡 Suggest tasks
            </button>
            <button
              type="button"
              onClick={() => setIntakeMode((m) => !m)}
              aria-pressed={intakeMode}
              className={`rounded-full border px-3 py-1 text-sm hover:bg-raised ${intakeMode ? 'border-accent text-accent' : 'border-line-strong text-accent'}`}
            >
              📝 Smart Intake
            </button>
          </div>
          {intakeMode && (
            <p className="text-sm text-muted">Paste messy handover notes. Genera turns them into accounts for you to review. Lines that look like passwords, plus emails and phone numbers, are removed first.</p>
          )}
          <textarea
            aria-label={intakeMode ? 'Handover notes' : 'Ask Genera'}
            rows={intakeMode ? 6 : 2}
            maxLength={intakeMode ? LIMITS.notes : LIMITS.message}
            className={inputClass}
            placeholder={intakeMode ? 'e.g. "Instagram is Leo\'s, he graduates in May. Venmo is under Priya…"' : 'Ask about your accounts, people, or tasks…'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (!intakeMode && e.key === 'Enter' && !e.shiftKey) submit(e)
            }}
          />
          {secretWarning && !intakeMode && <p className="text-sm text-danger">That looks like a password or code. Genera won't send it — please remove it.</p>}
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted">Sent to Groq to answer. Never type passwords.</span>
            <Button type="submit" variant="primary" disabled={agent.busy || !text.trim() || (secretWarning && !intakeMode)}>
              {agent.busy ? 'Working…' : intakeMode ? 'Read my notes' : 'Ask'}
            </Button>
          </div>
        </form>
      )}
      </>)}
    </aside>
  )
}

export function AskGeneraButton() {
  const agent = useAgent()
  return (
    <button
      type="button"
      data-guide="ask-genera"
      onClick={agent.open}
      className="flex items-center gap-2 rounded-full bg-accent px-5 py-3 font-semibold text-ink shadow-lg shadow-black/40 hover:bg-accent-hi focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <span aria-hidden="true">✨</span> Ask Genera
    </button>
  )
}

/** Keeps a bug in the agent panel from taking down the rest of the page. */
export class AgentErrorBoundary extends Component<{ children: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail?.() // give the docked space back to the page
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="no-print fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-danger/60 bg-surface p-4 text-soft shadow-2xl">
        Ask Genera hit a problem. The rest of the app still works.
        <button className="ml-2 text-accent underline" onClick={() => this.setState({ failed: false })}>
          Reopen
        </button>
      </div>
    )
  }
}
