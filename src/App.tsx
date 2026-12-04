import { Link, Outlet, Route, Routes } from 'react-router-dom'
import AccountMenu from './components/AccountMenu'
import AgentPanel, { AgentErrorBoundary, AskGeneraButton } from './components/agent/AgentPanel'
import { AgentProvider, useAgent } from './lib/agent/AgentProvider'
import Layout from './components/Layout'
import { Button, Card } from './components/ui'
import { useAuth } from './lib/auth'
import { useStore } from './lib/store'
import AccountDetailPage from './pages/AccountDetailPage'
import AccountsPage from './pages/AccountsPage'
import ChecklistPage from './pages/ChecklistPage'
import ContactPage from './pages/ContactPage'
import DashboardPage from './pages/DashboardPage'
import DataPage from './pages/DataPage'
import ReportPage from './pages/ReportPage'
import SignInPage from './pages/SignInPage'

/** Shows a loading or error state while a cloud club is being fetched. */
function WorkspaceGate() {
  const { status, syncError, retrySync, data } = useStore()
  const auth = useAuth()
  return (
    <>
      {auth.notice && (
        <div role="status" className="no-print mb-6 flex items-start justify-between gap-3 rounded-xl border border-accent/40 bg-brand px-4 py-3 text-soft">
          <span>{auth.notice}</span>
          <button className="text-accent" onClick={auth.dismissNotice} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}
      {status === 'loading' ? (
        <p className="py-20 text-center text-soft" role="status">
          Loading your club…
        </p>
      ) : status === 'error' && data.accounts.length === 0 && data.tasks.length === 0 ? (
        <Card className="mx-auto max-w-lg p-6 text-center">
          <p className="text-danger">{syncError}</p>
          <Button className="mt-4" onClick={retrySync}>
            Try again
          </Button>
        </Card>
      ) : (
        <Outlet />
      )}
    </>
  )
}

function Shell() {
  return (
    <AgentProvider>
      <ShellLayout />
    </AgentProvider>
  )
}

function ShellLayout() {
  const { isCloud, data } = useStore()
  const agent = useAgent()
  return (
    <>
      <Layout
        headerRight={<AccountMenu />}
        floating={agent.isOpen ? null : <AskGeneraButton />}
        panelOpen={agent.isOpen}
        footerNote={isCloud ? `Saved to the cloud${data.clubName ? ` · ${data.clubName}` : ''}.` : 'Saved in this browser only. Export a backup from Data.'}
      />
      <AgentErrorBoundary onFail={agent.close}>
        <AgentPanel />
      </AgentErrorBoundary>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="signin" element={<SignInPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route element={<WorkspaceGate />}>
          <Route index element={<DashboardPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="accounts/:id" element={<AccountDetailPage />} />
          <Route path="checklist" element={<ChecklistPage />} />
          <Route path="report" element={<ReportPage />} />
          <Route path="data" element={<DataPage />} />
          <Route
            path="*"
            element={
              <div>
                <h1 className="text-2xl font-bold">Page not found</h1>
                <Link to="/" className="text-accent underline">
                  Go to the dashboard
                </Link>
              </div>
            }
          />
        </Route>
      </Route>
    </Routes>
  )
}
