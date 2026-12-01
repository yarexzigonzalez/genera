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
  const color = { slate: 'text-fg', red: 'text-danger', amber: 'text-warn', green: 'text-ok' }[tone]
  return (
    <Link
      to={to}
      className="block rounded-lg border border-line bg-surface p-4 hover:border-accent hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="text-sm text-soft">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${color}`}>{value}</div>
      {children}
      <div className="mt-2 text-sm text-accent">View list →</div>
    </Link>
  )
}
