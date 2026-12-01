import { useAgent } from '../lib/agent/AgentProvider'
import { FLAG_LABELS, type FlagKey } from '../lib/flags'
import { Badge } from './ui'

/** Flag badges. With an accountId, each badge gets an "Explain" link that opens the agent. */
export default function FlagBadges({ flags, accountId }: { flags: FlagKey[]; accountId?: string }) {
  const agent = useAgent()
  if (flags.length === 0) return <Badge tone="green">No gaps flagged</Badge>
  return (
    <div className="flex flex-wrap gap-x-2 gap-y-1">
      {flags.map((f) => (
        <span key={f} className="inline-flex items-center gap-1">
          <Badge tone={f === 'incoming_unconfirmed' ? 'amber' : 'red'}>{FLAG_LABELS[f]}</Badge>
          {accountId && (
            <button
              type="button"
              className="no-print text-sm text-accent underline-offset-2 hover:underline"
              aria-label={`Explain ${FLAG_LABELS[f]}`}
              onClick={(e) => {
                e.stopPropagation()
                agent.explain(accountId, f)
              }}
            >
              Explain
            </button>
          )}
        </span>
      ))}
    </div>
  )
}
