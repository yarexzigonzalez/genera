/** Non-AI answers, so the assistant never shows a dead box when the AI is unavailable. */
import { FLAG_INFO, FLAG_LABELS, accountFlags, type FlagKey } from '../../src/lib/flags.js'
import type { ClubData } from '../../src/types.js'

export type FallbackReason = 'rate' | 'user' | 'global' | 'error' | 'guard'

export const FALLBACK_MESSAGES: Record<FallbackReason, string> = {
  rate: "Genera's AI is busy right now (the free AI service hit its per-minute limit). Try again in a minute.",
  user: "You've used today's Genera AI limit. It resets tomorrow.",
  global: "Genera's AI has reached today's limit for everyone. It resets tomorrow.",
  error: "Genera's AI couldn't answer right now.",
  guard: 'Smart Intake was paused because the notes look like they contain instructions aimed at the AI.',
}

export function explainWithoutAI(data: ClubData, accountId: string, flag: FlagKey): string {
  const a = data.accounts.find((x) => x.id === accountId)
  const info = FLAG_INFO[flag]
  return [
    `**${FLAG_LABELS[flag]}${a ? ` — ${a.serviceName}` : ''}**`,
    `Why it matters: ${info.why}`,
    'What to do:',
    ...info.fix.map((f) => `- ${f}`),
  ].join('\n')
}

export function askWithoutAI(data: ClubData): string {
  const order = { high: 0, medium: 1, low: 2 }
  const open = data.tasks.filter((t) => t.status === 'todo').sort((x, y) => order[x.priority] - order[y.priority])
  const flagged = data.accounts.filter((a) => accountFlags(a, data.accessEntries, data.tasks).length > 0).length
  if (open.length === 0) return 'Every checklist task has been marked done by a person. Review the Report before you sign off.'
  return [
    `Here's what your checklist says to do first (${open.length} open, ${flagged} account(s) with flags):`,
    ...open.slice(0, 3).map((t) => `- [${t.priority}] ${t.title}`),
  ].join('\n')
}

export function intakeWithoutAI(): string {
  return 'Add the accounts from your notes on the Accounts page with "+ Add account". Smart Intake can turn notes into accounts automatically when the AI is available.'
}
