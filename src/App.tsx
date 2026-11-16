import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AccountDetailPage from './pages/AccountDetailPage'
import AccountsPage from './pages/AccountsPage'

function Placeholder({ title }: { title: string }) {
  return <h1 className="text-2xl font-bold">{title}</h1>
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Placeholder title="Dashboard" />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="accounts/:id" element={<AccountDetailPage />} />
        <Route path="checklist" element={<Placeholder title="Checklist" />} />
        <Route path="report" element={<Placeholder title="Report" />} />
        <Route path="data" element={<Placeholder title="Data" />} />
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
