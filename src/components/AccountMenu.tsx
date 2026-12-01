import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LOCAL, useAuth } from '../lib/auth'
import { useStore } from '../lib/store'

const STATUS_TEXT = { saving: 'Saving…', saved: 'Saved', error: 'Not saved', loading: 'Loading…', local: '' } as const

/** Sign-in button, or the signed-in officer's menu: switch club, sync status, sign out. */
export default function AccountMenu() {
  const auth = useAuth()
  const store = useStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  if (!auth.configured) return null
  if (!auth.user) {
    return (
      <Link to="/signin" className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-ink hover:bg-accent-hi">
        Sign in
      </Link>
    )
  }

  const current = auth.clubs.find((c) => c.id === auth.workspace)
  const label = current ? current.name : 'Demo (this browser)'
  const initial = (auth.user.user_metadata?.full_name || auth.user.email || '?').trim().charAt(0).toUpperCase()

  return (
    <div className="relative" ref={ref}>
      <div className="flex items-center gap-2">
        {store.isCloud && store.status !== 'saved' && (
          <span className={`hidden text-sm @min-[640px]:inline ${store.status === 'error' ? 'text-danger' : 'text-muted'}`}>{STATUS_TEXT[store.status]}</span>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="flex items-center gap-2 rounded-lg border border-line-strong px-2 py-1.5 text-sm text-soft hover:bg-raised"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand font-semibold text-accent">{initial}</span>
          <span className="hidden max-w-40 truncate @min-[1024px]:inline">{label}</span>
          <span aria-hidden="true">▾</span>
        </button>
      </div>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-line bg-surface p-2 shadow-2xl">
          <p className="truncate px-2 py-1 text-sm text-muted">{auth.user.email}</p>
          <p className="px-2 pt-2 text-sm font-semibold text-soft">Open</p>
          {auth.clubs.map((c) => (
            <button
              key={c.id}
              role="menuitemradio"
              aria-checked={auth.workspace === c.id}
              onClick={() => {
                auth.setWorkspace(c.id)
                setOpen(false)
              }}
              className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-raised"
            >
              <span className="truncate">{c.name}</span>
              {auth.workspace === c.id && <span className="text-accent">✓</span>}
            </button>
          ))}
          <button
            role="menuitemradio"
            aria-checked={auth.workspace === LOCAL}
            onClick={() => {
              auth.setWorkspace(LOCAL)
              setOpen(false)
            }}
            className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-raised"
          >
            <span>Demo (this browser only)</span>
            {auth.workspace === LOCAL && <span className="text-accent">✓</span>}
          </button>
          {store.isCloud && (
            <p className={`px-2 py-1 text-sm ${store.status === 'error' ? 'text-danger' : 'text-muted'}`}>
              {store.status === 'error' ? store.syncError : `Cloud: ${STATUS_TEXT[store.status]}`}
              {store.status === 'error' && (
                <button className="ml-2 text-accent underline" onClick={store.retrySync}>
                  Retry
                </button>
              )}
            </p>
          )}
          <div className="my-2 border-t border-line" />
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false)
              navigate('/data')
            }}
            className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-raised"
          >
            Club & officers…
          </button>
          <button
            role="menuitem"
            onClick={async () => {
              setOpen(false)
              await auth.signOut()
              navigate('/')
            }}
            className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-raised"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
