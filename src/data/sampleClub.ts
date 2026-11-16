/**
 * SAMPLE DATA – "Westbrook Robotics Club" (fictional; all names are made up).
 *
 * HOW TO EDIT (no coding knowledge needed):
 *  - Each block in `sampleAccounts` is one account. Copy a block to add one.
 *  - `key` is a short unique nickname (letters/dashes, no spaces). It becomes the account's id.
 *  - `access` lists the people or roles who can get into that account.
 *  - Allowed values are listed next to each field. Anything else won't type-check.
 *  - `sampleTasks` (at the bottom) lists a few checklist tasks already done, for the demo.
 *
 * NEVER put real passwords, recovery codes, recovery emails or phone numbers in here.
 *
 * Current officers (incoming): Sam Okafor (President), Maya Chen (Treasurer), Diego Ruiz (Social Media Chair)
 * Former officers (outgoing):  Jordan Alvarez (former President), Priya Shah (former Treasurer),
 *                              Leo Park (former Social Media Chair)
 * Advisor:                     Dr. Helen Brooks (Faculty Advisor)
 */
import type {
  AccessDecision,
  Account,
  ClubData,
  OfficerStatus,
  Task,
} from '../types'

interface SampleAccess {
  personOrRole: string
  officerStatus: OfficerStatus // 'current' | 'former'
  accessReviewed: boolean // true | false
  decision: AccessDecision // 'retain' | 'remove' | 'undecided'
}

interface SampleAccount extends Omit<Account, 'id'> {
  key: string
  access: SampleAccess[]
}

export const SAMPLE_CLUB_NAME = 'Westbrook Robotics Club'

export const sampleAccounts: SampleAccount[] = [
  {
    key: 'gmail',
    serviceName: 'Gmail (westbrookrobotics@)',
    category: 'Email', // Email | Storage/Files | Social Media | Website | Finance/Payments | Communication | Other
    purpose: 'Main club email; used to sign up for most other accounts.',
    responsibleOwner: 'President',
    ownershipStatus: 'confirmed', // confirmed | unclear | former_officer
    incomingAccess: 'confirmed', // confirmed | unconfirmed
    recoveryStatus: 'former_officer', // current | former_officer | unknown
    notes: "Recovery phone is still Jordan's personal number.",
    access: [
      { personOrRole: 'Sam Okafor (President)', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
      { personOrRole: 'Jordan Alvarez (former President)', officerStatus: 'former', accessReviewed: true, decision: 'remove' },
    ],
  },
  {
    key: 'drive',
    serviceName: 'Google Drive',
    category: 'Storage/Files',
    purpose: 'Build logs, CAD files, competition paperwork, budget sheets.',
    responsibleOwner: 'President',
    ownershipStatus: 'confirmed',
    incomingAccess: 'confirmed',
    recoveryStatus: 'current',
    notes: "Several folders were created in Priya's personal Drive and shared with the club.",
    access: [
      { personOrRole: 'Sam Okafor (President)', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
      { personOrRole: 'Priya Shah (former Treasurer)', officerStatus: 'former', accessReviewed: false, decision: 'undecided' },
      { personOrRole: 'All club members (view only)', officerStatus: 'current', accessReviewed: false, decision: 'undecided' },
    ],
  },
  {
    key: 'instagram',
    serviceName: 'Instagram (@westbrookbots)',
    category: 'Social Media',
    purpose: 'Event announcements and competition photos.',
    responsibleOwner: 'Leo Park (former Social Media Chair)',
    ownershipStatus: 'former_officer',
    incomingAccess: 'unconfirmed',
    recoveryStatus: 'former_officer',
    notes: 'Login was shared by text last year. Ask Leo to hand over.',
    access: [
      { personOrRole: 'Leo Park (former Social Media Chair)', officerStatus: 'former', accessReviewed: false, decision: 'undecided' },
      { personOrRole: 'Diego Ruiz (Social Media Chair)', officerStatus: 'current', accessReviewed: false, decision: 'retain' },
    ],
  },
  {
    key: 'discord',
    serviceName: 'Discord server',
    category: 'Communication',
    purpose: 'Day-to-day chat for members and build teams.',
    responsibleOwner: 'President',
    ownershipStatus: 'confirmed',
    incomingAccess: 'confirmed',
    recoveryStatus: 'current',
    notes: 'Server ownership transferred to Sam in October.',
    access: [
      { personOrRole: 'Sam Okafor (President) – server owner', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
      { personOrRole: 'Jordan Alvarez (former President) – admin role', officerStatus: 'former', accessReviewed: true, decision: 'retain' },
    ],
  },
  {
    key: 'linktree',
    serviceName: 'Linktree',
    category: 'Social Media',
    purpose: 'Link in Instagram bio pointing to sign-up form and website.',
    responsibleOwner: '',
    ownershipStatus: 'unclear',
    incomingAccess: 'unconfirmed',
    recoveryStatus: 'unknown',
    notes: 'Nobody is sure who made this.',
    access: [],
  },
  {
    key: 'squarespace',
    serviceName: 'Squarespace website',
    category: 'Website',
    purpose: 'Public club website and sponsor page.',
    responsibleOwner: 'Jordan Alvarez (former President)',
    ownershipStatus: 'former_officer',
    incomingAccess: 'unconfirmed',
    recoveryStatus: 'former_officer',
    notes: "Billing is on Jordan's card; renews in March.",
    access: [
      { personOrRole: 'Jordan Alvarez (former President)', officerStatus: 'former', accessReviewed: false, decision: 'undecided' },
    ],
  },
  {
    key: 'venmo',
    serviceName: 'Venmo (club dues)',
    category: 'Finance/Payments',
    purpose: 'Collecting member dues and event fees.',
    responsibleOwner: 'Treasurer',
    ownershipStatus: 'unclear',
    incomingAccess: 'unconfirmed',
    recoveryStatus: 'former_officer',
    notes: "May be Priya's personal account. Check with the campus finance office.",
    access: [
      { personOrRole: 'Priya Shah (former Treasurer)', officerStatus: 'former', accessReviewed: false, decision: 'undecided' },
      { personOrRole: 'Maya Chen (Treasurer)', officerStatus: 'current', accessReviewed: false, decision: 'undecided' },
    ],
  },
  {
    key: 'canva',
    serviceName: 'Canva',
    category: 'Other',
    purpose: 'Flyers and social media graphics.',
    responsibleOwner: 'Social Media Chair',
    ownershipStatus: 'confirmed',
    incomingAccess: 'confirmed',
    recoveryStatus: 'current',
    notes: 'Uses the club Gmail to sign in.',
    access: [
      { personOrRole: 'Diego Ruiz (Social Media Chair)', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
    ],
  },
  {
    key: 'groupme',
    serviceName: 'GroupMe',
    category: 'Communication',
    purpose: 'Officer group chat.',
    responsibleOwner: 'Sam Okafor (President)',
    ownershipStatus: 'confirmed',
    incomingAccess: 'confirmed',
    recoveryStatus: 'current',
    notes: '',
    access: [
      { personOrRole: 'Sam Okafor (President)', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
      { personOrRole: 'Maya Chen (Treasurer)', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
      { personOrRole: 'Priya Shah (former Treasurer)', officerStatus: 'former', accessReviewed: false, decision: 'undecided' },
    ],
  },
  {
    key: 'campus-portal',
    serviceName: 'Campus org portal',
    category: 'Other',
    purpose: 'Official registration, room bookings, funding requests.',
    responsibleOwner: 'Dr. Helen Brooks (Faculty Advisor)',
    ownershipStatus: 'confirmed',
    incomingAccess: 'unconfirmed',
    recoveryStatus: 'current',
    notes: 'Officer roster must be updated before Sam can submit funding requests.',
    access: [
      { personOrRole: 'Dr. Helen Brooks (Faculty Advisor)', officerStatus: 'current', accessReviewed: true, decision: 'retain' },
      { personOrRole: 'Jordan Alvarez (former President)', officerStatus: 'former', accessReviewed: false, decision: 'undecided' },
    ],
  },
]

/**
 * Demo progress: checklist tasks that are already done, with who checked and how.
 * For auto tasks, `id` must follow the pattern `rule:accountKey:accessId` (use `-` for "none"),
 * e.g. 'transfer-ownership:discord:-'. See src/lib/rules.ts for the rule names.
 * Done tasks are kept even when the problem they fixed no longer shows up.
 */
export const sampleTasks: Task[] = [
  {
    id: 'transfer-ownership:discord:-',
    title: 'Transfer ownership of Discord server to a current officer',
    category: 'Account access & ownership',
    priority: 'high',
    accountId: 'discord',
    status: 'done',
    assignee: 'Sam Okafor',
    verificationNote: 'Jordan transferred server ownership to Sam on Oct 28; Sam saw the owner crown on his profile.',
    completedDate: '2026-10-28',
    source: 'auto',
  },
  {
    id: 'confirm-incoming-access:gmail:-',
    title: 'Confirm incoming leader can log in to Gmail (westbrookrobotics@)',
    category: 'Account access & ownership',
    priority: 'medium',
    accountId: 'gmail',
    status: 'done',
    assignee: 'Sam Okafor',
    verificationNote: 'Sam logged in to the club Gmail on his own laptop on Nov 2.',
    completedDate: '2026-11-02',
    source: 'auto',
  },
  {
    id: 'manual-canva-remove-leo',
    title: 'Remove Leo Park from the Canva team',
    category: 'Account access & ownership',
    priority: 'high',
    accountId: 'canva',
    status: 'done',
    assignee: 'Diego Ruiz',
    verificationNote: 'Diego removed Leo from the Canva team on Nov 9 and checked the member list.',
    completedDate: '2026-11-09',
    source: 'manual',
  },
  {
    id: 'handover-notes:-:-',
    title: 'Collect handover notes from outgoing officers',
    category: 'Recovery & admin continuity',
    priority: 'low',
    accountId: '',
    status: 'done',
    assignee: 'Sam Okafor',
    verificationNote: 'Got written notes from Jordan and Priya at the Nov 3 handover meeting; saved in Drive > Handover.',
    completedDate: '2026-11-03',
    source: 'auto',
  },
  {
    id: 'manual-sponsor-contacts',
    title: 'Get sponsor contact list from Jordan',
    category: 'Files & document transfer',
    priority: 'medium',
    accountId: '',
    status: 'todo',
    assignee: 'Sam Okafor',
    verificationNote: '',
    completedDate: '',
    source: 'manual',
  },
]

/** Converts the easy-to-edit format above into ClubSec's data model. The app adds the rest of the checklist from its rules. */
export function buildSampleData(): ClubData {
  const accounts: Account[] = []
  const accessEntries: ClubData['accessEntries'] = []
  for (const { key, access, ...rest } of sampleAccounts) {
    accounts.push({ id: key, ...rest })
    access.forEach((a, i) => accessEntries.push({ id: `${key}-${i}`, accountId: key, ...a }))
  }
  return {
    version: 1,
    clubName: SAMPLE_CLUB_NAME,
    accounts,
    accessEntries,
    tasks: sampleTasks.map((t) => ({ ...t })),
  }
}
