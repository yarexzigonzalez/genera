import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Turnstile from '../components/Turnstile'
import { Button, Card } from '../components/ui'
import { useAuth } from '../lib/auth'

export default function SignInPage() {
  const auth = useAuth()
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (auth.user) return <Navigate to="/" replace />

  if (!auth.configured) {
    return (
      <Card className="mx-auto max-w-lg p-6">
        <h1 className="text-2xl font-bold">Sign in</h1>
        <p className="mt-2 text-soft">Cloud sign-in isn't set up on this copy of Genera yet. You can keep using the demo; it saves to this browser.</p>
        <Link to="/" className="mt-4 inline-block text-accent hover:underline">
          ← Back to Genera
        </Link>
      </Card>
    )
  }

  async function google() {
    if (!token) return
    setBusy(true)
    setError('')
    try {
      auth.rememberHumanToken(token) // verified on our server once you're back from Google
      await auth.signInWithGoogle()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Card className="mx-auto max-w-lg p-6 @min-[640px]:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Sign in to Genera</h1>
      <p className="mt-2 text-soft">Signing in lets you:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-soft">
        <li>Save your club to the cloud instead of just this browser</li>
        <li>Invite other officers to work on the same club</li>
        <li>Use the Genera AI agent</li>
      </ul>

      <div className="mt-6 space-y-3">
        <p className="text-sm font-semibold text-soft">Step 1: Show you're a person</p>
        <Turnstile onToken={setToken} onExpire={() => setToken(null)} />
        <p className="text-sm font-semibold text-soft">Step 2: Sign in</p>
        <Button variant="primary" className="w-full py-3 text-base" disabled={!token || busy} onClick={google}>
          {busy ? 'Opening Google…' : 'Continue with Google'}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>

      <p className="mt-6 text-sm text-muted">
        Genera only receives your name and email from Google. It never sees your Google password, and it never stores passwords for your club's
        accounts either.
      </p>
      <Link to="/" className="mt-4 inline-block text-accent hover:underline">
        Or keep using the demo without an account →
      </Link>
    </Card>
  )
}
