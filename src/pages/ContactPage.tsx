import { useState } from 'react'
import { Card, PageHeader } from '../components/ui'

/**
 * Emails are stored reversed and base64-encoded, so they never appear as plain
 * text in the page source or the JS bundle. Simple scrapers that grep for
 * "@gmail.com" miss them. Teammates' emails are only decoded when someone
 * hovers, focuses, or taps their card.
 * To add one: node -e "console.log(Buffer.from([...'you@x.com'].reverse().join('')).toString('base64'))"
 */
export function decodeEmail(encoded: string): string {
  return [...atob(encoded)].reverse().join('')
}

const TEAM_EMAIL = 'bW9jLmxpYW1nQHBwYTJhcmVuZWc='
const REPO_URL = 'https://github.com/yarexzigonzalez/genera'

/** Alphabetical by last name. Fill in `role` (e.g. 'Lead Developer') to show it under the name. */
export const TEAM: Array<{ name: string; role?: string; email: string }> = [
  { name: 'Yarexzi Gonzalez', role: 'Lead Developer', email: 'bW9jLmxpYW1nQGdpenhlcmF5' },
  { name: 'Shreya Kannepalli', role: 'Design & UX', email: 'bW9jLmxpYW1nQGlsbGFwZW5uYWsuYXllcmhz' },
  { name: 'Sanjana Surisetty', role: 'Product & Pitch', email: 'bW9jLmxpYW1nQHl0dGVzaXJ1c2FuYWpuYXM=' },
  { name: 'Sanjana Undamati', role: 'Research & Survey Lead', email: 'bW9jLmxpYW1nQDUwaXRhbWFkbnVhbmFqbmFz' },
]

const mailto = (email: string, subject?: string) => `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

function TeamCard({ name, role, email }: { name: string; role?: string; email: string }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const open = hovered || focused || pinned
  const id = `email-${name.replace(/\W+/g, '-').toLowerCase()}`

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      className={`rounded-xl border bg-surface/90 p-5 shadow-lg shadow-black/30 transition duration-300 ease-out motion-reduce:transition-none ${
        open ? '-translate-y-1 border-accent/60 shadow-accent/10' : 'border-line'
      }`}
    >
      <button
        type="button"
        onClick={() => setPinned((p) => !p)}
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full items-center gap-4 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <span
          aria-hidden="true"
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-bold transition-colors duration-300 ${
            open ? 'bg-accent text-ink' : 'bg-brand text-accent'
          }`}
        >
          {initials(name)}
        </span>
        <span>
          <span className="block text-lg font-semibold text-fg">{name}</span>
          {role && <span className="block text-sm text-muted">{role}</span>}
        </span>
      </button>

      {/* Slides open: grid rows animate from 0fr to 1fr. */}
      <div
        id={id}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          open ? 'mt-3 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          {open && (
            <a href={mailto(decodeEmail(email))} className="inline-block break-all text-accent hover:underline">
              {decodeEmail(email)}
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ContactPage() {
  const teamEmail = decodeEmail(TEAM_EMAIL)
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Contact us" intro="Questions, feedback, or want Genera for your club? We'd love to hear from you." />

      <Card className="p-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted">Email the Genera team</p>
        <a href={mailto(teamEmail, 'Hello from Genera')} className="mt-1 inline-block break-all text-2xl font-bold text-accent hover:underline">
          {teamEmail}
        </a>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href={mailto(teamEmail, 'Hello from Genera')}
            className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink hover:bg-accent-hi"
          >
            Send us an email
          </a>
          <a
            href={mailto(teamEmail, 'Bug report')}
            className="inline-flex items-center rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-soft hover:bg-raised"
          >
            Report a bug
          </a>
        </div>
        <p className="mt-4 text-soft">Found a bug? Let us know what you clicked and what happened.</p>
      </Card>

      <section className="mt-10" aria-labelledby="team-heading">
        <h2 id="team-heading" className="text-2xl font-bold tracking-tight">
          Meet the team
        </h2>
        <p className="mt-1 text-soft">Hover over or tap a name to see their email.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {TEAM.map((m) => (
            <TeamCard key={m.name} {...m} />
          ))}
        </div>
      </section>

      <Card className="mt-10 p-6">
        <h2 className="text-lg font-semibold">About this project</h2>
        <p className="mt-2 text-soft">
          Built for <span className="font-semibold text-fg">AIC @ UW</span>, as part of <span className="font-semibold text-fg">Project Cycles Batch 04</span>.
        </p>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="mt-3 inline-block text-accent hover:underline">
          View the code on GitHub ↗
        </a>
      </Card>
    </div>
  )
}
