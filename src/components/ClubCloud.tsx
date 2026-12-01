import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { LOCAL, useAuth } from '../lib/auth'
import { moveLocalToCloud } from '../lib/cloud/moveToCloud'
import { loadLocalData, useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { Badge, Button, Card, inputClass } from './ui'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Create a cloud club, either empty or from this browser's data. */
export function CreateClubCard({ compact = false }: { compact?: boolean }) {
  const auth = useAuth()
  const local = loadLocalData()
  const hasLocal = local.accounts.length > 0
  const [name, setName] = useState(local.clubName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fromBrowser: boolean) {
    setBusy(true)
    setError('')
    try {
      if (fromBrowser) await moveLocalToCloud(auth, name)
      else auth.setWorkspace(await auth.createClub(name.trim() || 'My club'))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className={compact ? 'p-5' : 'p-6'}>
      <h2 className="text-lg font-semibold">Save your club to the cloud</h2>
      <p className="mt-1 text-soft">
        A cloud club is saved to your Genera account, can be shared with other officers, and works with the Genera agent.
      </p>
      <label className="mt-4 block text-sm font-semibold text-soft">
        Club name
        <input className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Westbrook Robotics Club" />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        {hasLocal && (
          <Button variant="primary" disabled={busy} onClick={() => run(true)}>
            Move my browser data to the cloud
          </Button>
        )}
        <Button variant={hasLocal ? 'secondary' : 'primary'} disabled={busy} onClick={() => run(false)}>
          Create an empty club
        </Button>
      </div>
      {hasLocal && (
        <p className="mt-2 text-sm text-muted">
          Copies the {local.accounts.length} accounts and checklist progress saved in this browser. The browser copy stays as your demo.
        </p>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </Card>
  )
}

interface Member {
  user_id: string
  email: string
  display_name: string
  role: 'owner' | 'officer'
}
interface Invite {
  id: string
  email: string
}

/** Officers in the open club, plus inviting more by email. */
function ClubOfficers({ clubId }: { clubId: string }) {
  const auth = useAuth()
  const [members, setMembers] = useState<Member[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    const [m, i] = await Promise.all([
      supabase.rpc('club_roster', { p_club: clubId }),
      supabase.from('club_invites').select('id, email').eq('club_id', clubId).is('accepted_at', null).order('created_at'),
    ])
    if (!m.error) setMembers(m.data as Member[])
    if (!i.error) setInvites(i.data as Invite[])
  }, [clubId])

  useEffect(() => {
    void load()
  }, [load])

  async function invite(e: FormEvent) {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!EMAIL_RE.test(clean)) return setMessage({ ok: false, text: 'Enter a full email address.' })
    if (members.some((m) => m.email === clean)) return setMessage({ ok: false, text: 'That person is already an officer in this club.' })
    const { error } = await supabase!.from('club_invites').insert({ club_id: clubId, email: clean })
    if (error) return setMessage({ ok: false, text: error.code === '23505' ? 'That email is already invited.' : error.message })
    setEmail('')
    setMessage({ ok: true, text: `Invited ${clean}. Tell them to sign in to Genera with Google using that email.` })
    void load()
  }

  async function revoke(id: string) {
    await supabase!.from('club_invites').delete().eq('id', id)
    void load()
  }

  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">Officers in this club</h2>
      <ul className="mt-3 divide-y divide-line">
        {members.map((m) => (
          <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              {m.display_name || m.email}
              {m.display_name && <span className="ml-2 text-sm text-muted">{m.email}</span>}
              {m.user_id === auth.user?.id && <span className="ml-2 text-sm text-muted">(you)</span>}
            </span>
            <Badge tone={m.role === 'owner' ? 'indigo' : 'slate'}>{m.role === 'owner' ? 'Owner' : 'Officer'}</Badge>
          </li>
        ))}
        {invites.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="text-soft">
              {i.email} <span className="text-sm text-muted">— invited, hasn't signed in yet</span>
            </span>
            <Button variant="ghost" className="text-danger" onClick={() => revoke(i.id)}>
              Cancel invite
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={invite} className="mt-4 flex flex-wrap items-end gap-2" data-guide="invite-officer">
        <label className="min-w-0 flex-1 basis-60 text-sm font-semibold text-soft">
          Invite an officer by email
          <input type="email" className={`${inputClass} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@school.edu" />
        </label>
        <Button type="submit" variant="primary">
          Invite
        </Button>
      </form>
      {message && <p className={`mt-2 text-sm ${message.ok ? 'text-ok' : 'text-danger'}`}>{message.text}</p>}
      <p className="mt-2 text-sm text-muted">Genera doesn't send emails. Invited officers join automatically the next time they sign in with that address.</p>
    </Card>
  )
}

/** The cloud section of the Data page. */
export default function ClubCloud() {
  const auth = useAuth()
  const store = useStore()
  if (!auth.configured) return null
  if (!auth.user) {
    return (
      <Card className="p-5">
        <h2 className="text-lg font-semibold">Save to the cloud and share with officers</h2>
        <p className="mt-1 text-soft">Right now everything is saved in this browser only. Sign in with Google to keep your club in the cloud and invite other officers.</p>
        <Link to="/signin" className="mt-3 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink hover:bg-accent-hi">
          Sign in
        </Link>
      </Card>
    )
  }
  if (store.workspace === LOCAL) return <CreateClubCard compact />
  return <ClubOfficers clubId={store.workspace} />
}
