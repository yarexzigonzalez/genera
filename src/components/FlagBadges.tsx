import { FLAG_LABELS, type FlagKey } from '../lib/flags'
import { Badge } from './ui'

export default function FlagBadges({ flags }: { flags: FlagKey[] }) {
  if (flags.length === 0) return <Badge tone="green">No gaps flagged</Badge>
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <Badge key={f} tone={f === 'incoming_unconfirmed' ? 'amber' : 'red'}>
          {FLAG_LABELS[f]}
        </Badge>
      ))}
    </div>
  )
}
