import { createPortal } from 'react-dom'
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-ink hover:bg-accent-hi disabled:opacity-50',
  secondary: 'bg-surface text-soft border border-line-strong hover:bg-raised',
  danger: 'bg-surface text-danger border border-danger/60 hover:bg-danger/10',
  ghost: 'text-soft hover:bg-raised',
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    />
  )
}

type Tone = 'red' | 'amber' | 'green' | 'slate' | 'indigo'
const tones: Record<Tone, string> = {
  red: 'bg-danger/10 text-danger ring-danger/40',
  amber: 'bg-warn/10 text-warn ring-warn/40',
  green: 'bg-ok/10 text-ok ring-ok/40',
  slate: 'bg-raised text-soft ring-line',
  indigo: 'bg-brand text-accent ring-accent/40',
}

export function Badge({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-sm font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  )
}

export const inputClass =
  'block w-full rounded-lg border border-line-strong bg-ink px-3 py-2 text-base text-fg placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent'

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-soft">{label}</span>
      {children}
      {hint && <span className="block text-sm text-muted mt-1">{hint}</span>}
    </label>
  )
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  className = inputClass,
  ariaLabel,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string }>
  className?: string
  ariaLabel?: string
}) {
  return (
    <select aria-label={ariaLabel} className={className} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function optionsFrom<T extends string>(labels: Record<T, string>): Array<{ value: T; label: string }> {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg rounded-xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="text-muted hover:text-fg text-xl leading-none" aria-label="Close">
            ×
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-surface/90 shadow-lg shadow-black/30 ${className}`}>{children}</div>
}

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {intro && <p className="mt-2 max-w-3xl text-base text-soft">{intro}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** Short in-form reminder. The full "never stores passwords" statement lives once, in the footer. */
export function NoSecretsNote({ className = '' }: { className?: string }) {
  return (
    <p className={`rounded-lg bg-brand px-3 py-2 text-sm text-accent ${className}`}>
      🔒 Don't type passwords or recovery codes into this form.
    </p>
  )
}
