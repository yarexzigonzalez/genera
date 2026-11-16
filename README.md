# ClubSec

ClubSec helps an incoming student club leader take over the club's online accounts:

1. **List the club's accounts** (email, shared drive, social media, website, payment apps, chat servers…).
2. **Map who has access** to each one, including former officers.
3. **Spot gaps:** missing or unclear owners, accounts owned by former officers, unconfirmed logins, outdated recovery contacts, and former officers who still have access.
4. **Work through a handover checklist.** ClubSec creates the checklist from the gaps it finds. A task is only "done" when a person confirms it and writes down how.
5. **Print a handover report** (or save it as a PDF) for the club's records.

> 🔒 **ClubSec never stores passwords or recovery codes.** It has no fields for them. Text that looks like a password or code is refused, and fields not in the data model are dropped on import.

ClubSec doesn't connect to, log in to, or check any service. Everything it shows comes from what officers typed in.

## Tech stack

Vite + React 19 + TypeScript, Tailwind CSS v4, React Router, Vitest. There's no backend and no login. Data lives in the browser's `localStorage`.

## Setup and run

You need Node.js 20 or newer.

```bash
npm install
npm run dev        # start the dev server at http://localhost:5173
npm test           # run the unit and render tests once
npm run build      # type-check and build into dist/
npm run preview    # serve the production build locally
```

To try it quickly, open the app and click **Try it with demo data** (or go to **Data → Load demo data**).

## Deploy to Vercel

The repo is ready to deploy as is. `vercel.json` sends every route to `index.html`, so links like `/accounts/gmail` work when the page is reloaded.

**From the Vercel website:**

1. Push this repo to GitHub.
2. In Vercel, click **Add New… → Project** and import the repo.
3. Vercel detects **Vite**. Keep the defaults: build command `npm run build`, output directory `dist`.
4. Click **Deploy**.

**From the command line:**

```bash
npm i -g vercel
vercel          # first time: answer the prompts and accept the Vite defaults
vercel --prod   # deploy to production
```

No environment variables are needed.

## Project layout

```
src/
  types.ts              Data model (Account, AccessEntry, Task) and plain-language labels
  lib/storage.ts        The ONLY module that touches localStorage (swap it out for a backend later)
  lib/data.ts           Validation for saved and imported data, secret-text guard, id and date helpers
  lib/rules.ts          Checklist rules: generateTasks / mergeTasks / syncTasks (pure functions)
  lib/flags.ts          Account gap flags and filters
  lib/tasks.ts          Mark-done validation, filtering, sorting, progress stats
  lib/store.tsx         React context: holds the data, re-syncs the checklist after each change, saves
  data/sampleClub.ts    Demo data for the fictional Westbrook Robotics Club (meant to be edited by hand)
  pages/                Dashboard, Accounts, Account detail, Checklist, Report, Data
  components/           Forms, dialogs, the access map, and shared UI pieces
```

### Editing the sample data

`src/data/sampleClub.ts` uses a nested format: each account lists its own `access` entries, and the allowed values are written in comments next to each field. Copy a block to add an account. TypeScript reports a typo in a value when you run `npm run build`. `sampleTasks` at the bottom lists the demo's already-completed tasks. Use fictional names only.

## Checklist rules

| When… | Task | Priority |
|---|---|---|
| Ownership is unclear | Confirm who owns {service} | High |
| A former officer owns it | Transfer ownership of {service} to a current officer | High |
| Incoming access is unconfirmed | Confirm incoming leader can log in to {service} | Medium |
| Recovery contact belongs to a former officer or is unknown | Update recovery contact for {service} | High |
| A former officer's access is set to "keep" or "not decided" | Review and remove {person}'s access to {service} | High |
| An access entry hasn't been reviewed | Review {person}'s access to {service} | Medium |
| Category is Storage/Files | Confirm shared files/folders for {service} are owned by a club account | Medium |
| Always | Record who checked each task and when; Collect handover notes from outgoing officers | Low |

Task ids are `rule:accountId:accessEntryId` (with `-` for none), so a task keeps its progress every time the checklist is regenerated.

## Decisions

Where the spec was ambiguous, I picked the simplest option:

- **The checklist regenerates automatically** after every change to accounts or access, so there's no "Regenerate" button. Regenerating keeps each task's status, assignee, note, and date. It drops auto tasks whose issue is gone only if they're still to-do. Done tasks and manual tasks always stay.
- **No duplicate review tasks.** If a former officer already has a "Review and remove…" task, ClubSec doesn't also add a plain "Review {person}'s access" task for them.
- **Setting a former officer's decision to "Remove access" resolves the flag and the remove task.** The access map then tells you to delete the row once the person is actually removed from the service. ClubSec can't check this.
- **A blank "Responsible" field counts as a missing or unclear owner** for the flag. The *task* only follows the ownership status, as the spec says.
- **The "Ownership problems" count** on the dashboard is accounts flagged *Missing/unclear owner* or *Former officer owns*.
- **The mark-done dialog asks "Who checked it?"** and saves the answer as the task's assignee. "Reopen" sets a task back to to-do, keeps the note, and clears the date.
- **Deleting an account** removes its access entries and its open auto tasks. Completed tasks stay in the record.
- **Secret guard:** text like `password: …`, `PIN is …`, or `backup codes = …` is refused in every free-text field. It's a simple pattern check, so it won't catch everything.
- **Import replaces all data** (after a confirm). It doesn't merge. Unknown fields are dropped, and a "done" task without a verification note is imported as to-do.
- **Load demo, Reset, Export, and Import** are on a separate **Data** page to keep the header simple. The dashboard's Start here guide also has a demo button.
- **Club name** was added (Data page) so the dashboard and report have a title.

## Limitations

- **Data lives in a single browser.** Clearing site data, using a private window, or switching devices loses it. Export a JSON backup regularly, and use export/import to share with another officer. There's no multi-user editing or sync.
- **Nothing is verified automatically.** ClubSec doesn't connect to Google, Instagram, Venmo, or any other service. Flags and "done" marks only reflect what people entered. The report doesn't mean an account is secure.
- **No login or access control.** Anyone using the browser can see and change the data. Don't use a shared or public computer.
- The secret guard is a pattern check and can be worked around. Officers still need to avoid typing secrets.
- No undo, other than Reopen for tasks. Deletes ask for confirmation first.
- English only. Accessibility was considered (labels, focus rings, keyboard Escape for dialogs) but hasn't been audited.

## Testing

`npm test` runs:

- **Rules engine** (`src/lib/rules.test.ts`): every rule, stable ids, merge behaviour (keeps progress, drops fixed to-dos, keeps done and manual tasks, renames), idempotency, and the sample data.
- **Flags, task helpers, data validation, storage**: unit tests.
- **Render smoke tests** (`src/App.smoke.test.tsx`): every route renders with empty and demo data; the "Start here" guide appears when there's no data; dashboard filter links work; the report has all sections; no "you are secure" language.

Clicks, dialogs, and printing aren't covered by automated tests in the repo. They were checked by hand in headless Chrome during development.
