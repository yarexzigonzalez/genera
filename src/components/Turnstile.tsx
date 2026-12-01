import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render(el: HTMLElement, options: Record<string, unknown>): string
      remove(id: string): void
    }
  }
}

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined
let scriptPromise: Promise<void> | null = null

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      scriptPromise = null
      reject(new Error('Could not load the human check.'))
    }
    document.head.appendChild(s)
  })
  return scriptPromise
}

/** Cloudflare Turnstile widget. The token it produces is verified on the server. */
export default function Turnstile({ onToken, onExpire }: { onToken: (token: string) => void; onExpire?: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const cb = useRef({ onToken, onExpire })
  cb.current = { onToken, onExpire }

  useEffect(() => {
    if (!SITE_KEY) return
    let id: string | undefined
    let cancelled = false
    loadScript()
      .then(() => {
        if (cancelled || !el.current || !window.turnstile) return
        id = window.turnstile.render(el.current, {
          sitekey: SITE_KEY,
          theme: 'dark',
          callback: (token: string) => cb.current.onToken(token),
          'expired-callback': () => cb.current.onExpire?.(),
          'error-callback': () => cb.current.onExpire?.(),
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
      if (id && window.turnstile) window.turnstile.remove(id)
    }
  }, [])

  if (!SITE_KEY) return <p className="text-sm text-warn">The human check isn't set up on this site (VITE_TURNSTILE_SITE_KEY is missing).</p>
  return <div ref={el} className="min-h-[65px]" />
}
