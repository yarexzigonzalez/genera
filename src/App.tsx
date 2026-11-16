import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AccountDetailPage from './pages/AccountDetailPage'
import AccountsPage from './pages/AccountsPage'
import ChecklistPage from './pages/ChecklistPage'
import DashboardPage from './pages/DashboardPage'
import DataPage from './pages/DataPage'

function Placeholder({ title }: { title: string }) {
  return <h1 className="text-2xl font-bold">{title}</h1>
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="accounts/:id" element={<AccountDetailPage />} />
        <Route path="checklist" element={<ChecklistPage />} />
        <Route path="report" element={<Placeholder title="Report" />} />
        <Route path="data" element={<DataPage />} />
        <Route
          path="*"
          element={
            <div>
              <h1 className="text-2xl font-bold">Page not found</h1>
              <Link to="/" className="text-indigo-700 underline">Go to the dashboard</Link>
            </div>
          }
        />
      </Route>
    </Routes>
  )
}
