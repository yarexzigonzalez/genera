import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/accounts', label: 'Accounts' },
  { to: '/checklist', label: 'Checklist' },
  { to: '/report', label: 'Report' },
  { to: '/data', label: 'Data' },
]

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print bg-white border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <NavLink to="/" className="flex items-center gap-2 font-bold text-lg text-indigo-700">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            ClubSec
          </NavLink>
          <nav className="flex flex-wrap gap-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm font-medium ${
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">
        <Outlet />
      </main>
      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3 text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1 justify-between">
          <span>🔒 ClubSec never stores passwords or recovery codes.</span>
          <span>Your data stays in this browser only. Use Data → Export to back it up.</span>
        </div>
      </footer>
    </div>
  )
}
