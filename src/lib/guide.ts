/**
 * How-to content for Genera. Shown in the "?" help popup, and searched by the
 * agent's search_app_guide tool, so both always say the same thing.
 * `route` + `highlight` let the agent point at the right part of the app
 * (elements carry a matching data-guide="..." attribute).
 */
export interface GuideSection {
  id: string
  title: string
  steps: string[]
  keywords: string[]
  route: string
  highlight?: string
}

export const GUIDE: GuideSection[] = [
  {
    id: 'add-accounts',
    title: '1. List your club accounts',
    steps: [
      'Open Accounts and click "+ Add account".',
      'Add every account the club logs in to: email, shared drives, social media, website, payment apps, chat servers.',
      'Answer the plain-language questions (who owns it, can the new leader log in, whose recovery email/phone is it). Never type passwords or codes.',
    ],
    keywords: ['add', 'account', 'new', 'service', 'instagram', 'gmail', 'venmo', 'inventory', 'list'],
    route: '/accounts',
    highlight: 'add-account',
  },
  {
    id: 'access-map',
    title: '2. Write down who has access',
    steps: [
      'Open an account from the Accounts list.',
      'In the Access map, add every person or role who can log in, including former officers.',
      'Tick "Reviewed" once you have looked at their access, and choose Keep, Remove, or Not decided.',
      'Choosing "Remove access" adds a "Confirm … was removed" task. The flag stays until someone marks that task done.',
    ],
    keywords: ['access', 'people', 'person', 'role', 'former', 'officer', 'remove', 'review', 'who', 'map'],
    route: '/accounts',
  },
  {
    id: 'flags',
    title: 'What the red and yellow flags mean',
    steps: [
      'Flags are gaps Genera spotted in what you entered: unclear owner, former officer owns it, new leader can\'t log in yet, outdated recovery contact, or a former officer still has access.',
      'Use the "Show" filter on Accounts to list accounts with a particular flag.',
      'Click "Explain" next to a flag to see why it matters and what to do.',
    ],
    keywords: ['flag', 'badge', 'red', 'yellow', 'gap', 'problem', 'warning', 'explain', 'filter'],
    route: '/accounts',
    highlight: 'flag-filter',
  },
  {
    id: 'checklist',
    title: '3. Work through the checklist',
    steps: [
      'The Checklist fills itself in from your accounts and access map, and updates as you make changes.',
      'Filter by status, priority, or who it is assigned to. Type a name in "Assigned to" to hand a task to someone.',
      'Add your own tasks with "+ Add task".',
    ],
    keywords: ['checklist', 'task', 'todo', 'assign', 'priority', 'filter', 'add task'],
    route: '/checklist',
    highlight: 'add-task',
  },
  {
    id: 'mark-done',
    title: 'Marking a task done',
    steps: [
      'Click "Mark done…" on a task.',
      'Write how you confirmed it, for example "Logged in as new president on Nov 20". A task cannot be done without this note.',
      'The date fills in as today; change it if needed. Use "Reopen" to undo.',
    ],
    keywords: ['done', 'complete', 'finish', 'verify', 'verified', 'note', 'mark', 'reopen'],
    route: '/checklist',
  },
  {
    id: 'report',
    title: '4. Print the handover report',
    steps: [
      'Open Report for a summary of accounts, open gaps, completed tasks, and remaining work.',
      'Click "Print / Save as PDF" and keep the file with your club records. Both officers can sign at the bottom.',
    ],
    keywords: ['report', 'print', 'pdf', 'summary', 'sign', 'save'],
    route: '/report',
    highlight: 'print-report',
  },
  {
    id: 'data',
    title: 'Saving, sharing, and backing up',
    steps: [
      'Without signing in, Genera saves to this browser only. Use Data → Export to download a backup, and Import to load it elsewhere.',
      'Sign in with Google to save your club to the cloud and invite other officers by email from the Data page.',
      'Signed in, "Move my browser data to the cloud" copies what you entered here into a new cloud club.',
    ],
    keywords: ['save', 'cloud', 'backup', 'export', 'import', 'share', 'invite', 'officer', 'sign in', 'login', 'google', 'data', 'demo', 'reset'],
    route: '/data',
    highlight: 'invite-officer',
  },
  {
    id: 'agent',
    title: 'Ask Genera (AI agent)',
    steps: [
      'Sign in and open "Ask Genera" in the bottom-right corner. Turning it on sends the club data it looks up to Groq, our AI provider.',
      'Ask things like "What should I fix first?" or "Which accounts depend on Jordan?". Genera looks up your accounts and tasks to answer.',
      'Genera can suggest tasks and changes, but nothing changes until an officer clicks Approve. It can never mark tasks done or delete anything.',
      'Use "Smart Intake" to paste messy handover notes; Genera turns them into accounts for you to review. Anything that looks like a password is removed first.',
    ],
    keywords: ['ai', 'agent', 'ask', 'genera', 'assistant', 'groq', 'suggest', 'intake', 'notes', 'approve', 'chat'],
    route: '/',
    highlight: 'ask-genera',
  },
]

/** Simple keyword search over the guide. Returns the best matches first. */
export function searchGuide(query: string, limit = 2): GuideSection[] {
  const words = query.toLowerCase().match(/[a-z0-9]+/g) ?? []
  if (words.length === 0) return GUIDE.slice(0, limit)
  const scored = GUIDE.map((section) => {
    const haystack = `${section.title} ${section.steps.join(' ')}`.toLowerCase()
    let score = 0
    for (const w of words) {
      if (w.length < 3) continue
      if (section.keywords.some((k) => k === w || k.startsWith(w) || w.startsWith(k))) score += 3
      if (haystack.includes(w)) score += 1
    }
    return { section, score }
  })
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.section)
}
