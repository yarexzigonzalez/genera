import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import HelpButton from './HelpButton'

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/accounts', label: 'Accounts' },
  { to: '/checklist', label: 'Checklist' },
  { to: '/report', label: 'Report' },
  { to: '/data', label: 'Data' },
  { to: '/contact', label: 'Contact' },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-base font-medium ${isActive ? 'bg-brand text-accent' : 'text-soft hover:bg-raised hover:text-fg'}`

export default function Layout({
  headerRight,
  floating,
  footerNote,
  panelOpen = false,
}: {
  /** Account / workspace controls shown on the right of the header. */
  headerRight?: ReactNode
  /** Extra floating buttons (e.g. Ask Genera) stacked with the help button. */
  floating?: ReactNode
  footerNote?: ReactNode
  /** True while the Ask Genera panel is docked open: on desktop the page makes room for it. */
  panelOpen?: boolean
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setMenuOpen(false), [location.pathname])

  return (
    // On desktop (lg, ≥1024px) the panel is a fixed right column, so the whole page
    // gets matching right padding and reflows beside it instead of sitting under it.
    <div
      id="app-shell"
      className={`flex min-h-screen min-w-0 flex-col transition-[padding] duration-300 ease-out motion-reduce:transition-none print:!pr-0 ${
        panelOpen ? 'lg:pr-[var(--panel-w)]' : ''
      }`}
    >
      <header className="no-print @container sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-fg">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            Genera
          </NavLink>
          <nav aria-label="Main" className="hidden flex-1 gap-1 @min-[768px]:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 @min-[768px]:ml-0">
            {headerRight}
            <button
              type="button"
              className="rounded-lg p-2 text-soft hover:bg-raised @min-[768px]:hidden"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav id="mobile-menu" aria-label="Main" className="border-t border-line px-4 pb-4 pt-2 @min-[768px]:hidden">
            <div className="flex flex-col gap-1">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                  {l.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Pages use container queries (@min-[…]) so they respond to the space left beside the panel. */}
      <div className="@container flex-1">
        <main className="mx-auto w-full max-w-7xl px-4 py-8 pb-28 sm:px-6">
          <Outlet />
        </main>
      </div>

      <footer className="no-print border-t border-line bg-ink/60">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-4 pr-20 text-sm text-muted sm:px-6 sm:pr-20">
          <span>🔒 Genera never stores passwords or recovery codes.</span>
          <span>{footerNote ?? 'Pass your club’s accounts to the next generation of leaders.'}</span>
        </div>
      </footer>

      <div
        className={`no-print fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 transition-[right] duration-300 ease-out motion-reduce:transition-none ${
          panelOpen ? 'lg:right-[calc(var(--panel-w)+1rem)]' : ''
        }`}
      >
        <HelpButton />
        {floating}
      </div>
    </div>
  )
}
