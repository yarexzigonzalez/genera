import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export default function StatCard({
  to,
  label,
  value,
  tone = 'slate',
  children,
}: {
  to: string
  label: string
  value: ReactNode
  tone?: 'slate' | 'red' | 'amber' | 'green'
  children?: ReactNode
}) {
  const color = { slate: 'text-slate-900', red: 'text-red-700', amber: 'text-amber-700', green: 'text-green-700' }[tone]
  return (
    <Link
      to={to}
      className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-indigo-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      <div className="text-sm text-slate-600">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${color}`}>{value}</div>
      {children}
      <div className="mt-2 text-xs text-indigo-700">View list →</div>
    </Link>
  )
}
