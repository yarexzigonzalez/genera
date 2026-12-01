# Genera

**Genera – pass your club's accounts to the next generation of leaders.**

Every year, student clubs lose access to their own Instagram, Venmo, Google Drive, and website because the person who set them up graduated. Genera helps an incoming leader take over properly:

1. **List the club's accounts:** email, shared drives, social media, website, payment apps, chat servers.
2. **Map who has access** to each one, including former officers.
3. **Spot gaps:** unclear owners, accounts owned by former officers, unconfirmed logins, outdated recovery contacts, and former officers who still have access.
4. **Work through a handover checklist** that Genera builds from those gaps. A task is only "done" when a person confirms it and writes down how.
5. **Ask the Genera AI agent** what to fix first. It looks up your club's data with tools, explains the gaps, and proposes changes that an officer approves.
6. **Print a handover report** for the club's records.

> 🔒 **Genera never stores passwords or recovery codes.** There are no fields for them, text that looks like one is refused, and nothing secret-looking is ever sent to the AI.

Genera doesn't log in to or check any outside service. Flags and "done" marks reflect what officers entered and confirmed.

Live site: https://genera-club.vercel.app

## Features

- **Demo mode, no account needed.** "Try the demo" loads the fictional Westbrook Robotics Club and saves to this browser only.
- **Google sign-in and cloud clubs** (Supabase). Officers share a club by email invite, and row-level security keeps each club private to its members.
- **Rules engine** (`src/lib/rules.ts`, `src/lib/flags.ts`): pure, unit-tested functions that turn accounts and access into flags and checklist tasks.
- **Genera AI agent**, a real tool-calling agent (details below).
- **Smart Intake:** paste messy handover notes and get structured accounts to review. Secrets are removed first.
- **Printable report**, JSON export/import, a "?" help guide, and layouts for phones and large screens. The dark brand colors are checked against WCAG AA contrast in tests.

## The Genera AI agent

The agent is more than a chatbot. When an officer asks something, the model **decides which tools to call**, the server runs them on that officer's club data, the results go back to the model, and this repeats (up to 4 steps) until it can answer.

```
Officer asks ─▶ /api/agent (Vercel function)
                  • verifies the Supabase session, AI opt-in, and human check
                  • enforces daily limits, scrubs secrets, runs the prompt-injection check
                  • loop (≤ 4 steps): Groq model picks tools ─▶ server runs them on the
                    officer's own data (queried AS that officer, so RLS applies) ─▶ results back
                ◀─ streams steps, proposal cards, and the answer to the panel
```

| Tool | Kind | What it does |
|---|---|---|
| `list_accounts` | read | Accounts with their flags, filterable by flag or category |
| `get_account` | read | One account's details, access list, flags (with the rule that raised each), and open tasks |
| `list_tasks` | read | Checklist tasks by status, priority, account, or assignee |
| `search_app_guide` | read | Searches the same how-to content as the "?" help popup |
| `show_in_app` | read | Takes the officer to a page and highlights a button or section |
| `propose_tasks` | proposes | New tasks the rules don't cover. Duplicates of existing tasks are skipped |
| `propose_access_change` | proposes | e.g. mark Leo Park's Instagram access as "Remove" |
| `propose_account_update` | proposes | e.g. set Linktree's owner to "Social Media Chair" |

**Officers stay in control.**
- Action tools only create **proposal cards**. Nothing changes until an officer clicks **Approve**, and approved items get a "Suggested by Genera" badge.
- The agent can't mark tasks done, can't delete anything, and has no tool that touches secrets.
- Club text (notes, purpose fields, pasted notes) is wrapped as untrusted data, never treated as instructions.
- A prompt-injection pre-filter (Llama Prompt Guard 2) checks what the officer types. A high score shows a warning and limits the agent to read-only tools for that question. It doesn't hard-block, because security words like "password" and "admin" trigger it often.
- Answers that claim something "is secure" get a correction attached. Every AI answer is labelled "AI-generated – double-check."

**Smart Intake** uses a strict JSON schema. The model's output is re-validated, secret-looking values are dropped, and the results are shown as a review list. Accounts the club already has only get new people added.

**Explain** links on every flag work in demo mode too, using built-in plain-language guidance. Signed in, they use the AI for an explanation specific to that account.

### What data is sent to Groq, and why

The AI runs on [Groq](https://groq.com)'s free tier. AI is **opt-in**: the first time an officer opens "Ask Genera", it explains the following and asks them to agree.

- **Sent:** the officer's question, plus the club information the agent looks up to answer it: account names, categories, purposes, who is responsible, statuses, people/roles with access, task titles, and account notes. For Smart Intake, the pasted notes.
- **Removed first:** lines that look like passwords or codes, in the browser and again on the server. Smart Intake also removes email addresses and phone numbers.
- **Why:** the model needs the facts to give answers about *your* club instead of generic advice.
- **Never sent:** passwords, recovery codes, or recovery contacts. Genera doesn't store them in the first place.

### Models and limits

| Use | Model (Groq) |
|---|---|
| Main agent (tool calling) | `openai/gpt-oss-120b` |
| Smart Intake and "Explain this flag" | `openai/gpt-oss-20b` |
| Prompt-injection pre-filter | `meta-llama/llama-prompt-guard-2-86m` |

Groq's free tier allows, per model, about 8K tokens per minute and 200K tokens (1K requests) per day. Genera stays inside it:
- small summaries from tools instead of raw rows, and at most 4 steps per question
- **50 AI requests per officer per day** (questions, explains, and Smart Intake together). Change `PER_USER_DAILY_LIMIT` in `server/agent/limits.ts`, or set `GENERA_AI_DAILY_LIMIT_PER_USER` in Vercel.
- an app-wide daily cap per model, set below Groq's free allowance (150K tokens; 150 agent questions or 400 explains and intakes)
- size limits on input and output

A request only counts once Groq has actually answered. If a cap is reached, or Groq returns a 429 or an error, the panel falls back to non-AI guidance from the rules engine. Those fallbacks don't use up anyone's daily allowance. Usage is stored in Supabase (`ai_usage`).

Replies are rendered as clean text with short paragraphs and bullet lists. Markdown symbols, headings, and tables from the model are converted, never shown raw.

## Tech stack

Vite + React 19 + TypeScript, Tailwind CSS v4, React Router, Supabase (Postgres, Auth, row-level security), Vercel Functions (`/api`), Groq, Cloudflare Turnstile, Vitest, PGlite.

```
src/
  types.ts                 Data model (Account, AccessEntry, Task) — no fields for secrets
  lib/rules.ts, flags.ts   Rules engine: checklist tasks, flags, and plain-language explanations
  lib/storage.ts           The only module that touches browser storage (demo mode)
  lib/store.tsx            App state; saves to this browser or syncs a cloud club by diff
  lib/auth.tsx             Google sign-in, clubs, invites, human check
  lib/cloud/               Row mapping, diffs, and Supabase reads/writes
  lib/agent/               Shared agent types, proposal approval, panel state
  lib/guide.ts             How-to content (help popup + the agent's search_app_guide)
  components/agent/        Ask Genera panel
  data/sampleClub.ts       Demo data (fictional; edit by hand)
api/
  agent.ts                 POST /api/agent — the agent (streams NDJSON)
  verify-human.ts          POST /api/verify-human — server-side Turnstile check
server/
  agent/                   Tools, loop, Groq client, prompt guard, Smart Intake, fallbacks, limits
  supabase.ts, http.ts     Session checks and helpers for the functions
supabase/
  migrations/              Schema, grants, and RLS policies
  rls.test.ts              RLS tests on real Postgres (PGlite)
  integration.test.ts      Optional end-to-end tests against a real Supabase
```

## Run it locally

You need Node.js 20+.

```bash
npm install
cp .env.example .env.local   # fill in the values (see below); .env.local is gitignored
npm run dev                  # http://localhost:5173 — also serves /api locally
npm test                     # unit, render, RLS, and agent tests
npm run build                # type-check and build
```

Without any `.env.local`, Genera runs as the local-only demo: sign-in and the agent are hidden, and everything else works.

### Environment variables

| Name | Where it's used | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | browser + functions | no |
| `VITE_SUPABASE_ANON_KEY` | browser + functions (Supabase publishable key) | no, but protected by RLS |
| `VITE_TURNSTILE_SITE_KEY` | browser | no |
| `GROQ_API_KEY` | `/api/agent` only | **yes** |
| `SUPABASE_SERVICE_ROLE_KEY` | `/api` only: the AI usage counter and recording a passed human check | **yes** |
| `TURNSTILE_SECRET_KEY` | `/api/verify-human` only | **yes** |
| `GENERA_AI_DAILY_LIMIT_PER_USER` | `/api/agent` (optional, default 50) | no |

Secrets never start with `VITE_`, so Vite never puts them in the browser bundle. The service-role key is **never** used by agent tools. They query as the signed-in officer.

## Setting up the cloud features

1. **Database.** In Supabase, open **SQL Editor → New query**, paste the whole of each file in `supabase/migrations/` in order (`20261130000001_genera_init.sql`, then `20261201000001_ai_quota_on_success.sql`), and click **Run** after each. Alternatively, with the Supabase CLI: `supabase link` then `supabase db push`.
2. **Google sign-in.**
   - In Google Cloud, create an OAuth client of type **Web application**.
     - Authorized JavaScript origins: `https://genera-club.vercel.app` and `http://localhost:5173`.
     - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
   - Paste the client ID and secret into Supabase under **Authentication → Providers → Google**.
3. **Redirect URLs.** In Supabase **Authentication → URL Configuration**:
   - Set the Site URL to `https://genera-club.vercel.app`.
   - Add these redirect URLs: `https://genera-club.vercel.app/**`, `http://localhost:5173/**`, and `https://genera-club-*.vercel.app/**` (for preview deployments).
4. **Turnstile.** In Cloudflare **Turnstile**, list every hostname the site runs on: `genera-club.vercel.app`, `localhost`, and any preview hostname you test on.
5. **Vercel.** Add the six required environment variables for Production and Preview, then redeploy.

Free Supabase projects pause after about a week without activity. Open the app a day before a demo so it's awake.

## Deploy

The repo deploys to Vercel as is. `vercel.json` sends every non-API route to `index.html`, gives the functions a 60-second limit, and adds basic security headers. Pushing a branch creates a preview deployment, and merging to `main` deploys production.

## Testing

`npm test` runs:

- **Rules engine and flags:** every rule, stable task IDs, and merge behavior.
- **Row-level security** (`supabase/rls.test.ts`): runs the real migration in PGlite and checks, as different officers, that:
  - you only see your own clubs
  - signed-out visitors get nothing
  - invites work only for the invited email
  - a done task needs a verification note
  - officers can't mark themselves human-verified
  - the AI usage counter is server-only
- **Agent** (`server/agent/*.test.ts`):
  - every tool
  - the agent loop with a fake model that returns scripted tool calls
  - the step cap and read-only mode
  - 429 and daily-cap fallbacks
  - prompt-guard handling
  - Smart Intake scrubbing and validation
  - the Groq client request format
- **Proposal approval:** approved items become to-do tasks or real edits, re-validated, never "done".
- **Render smoke tests** for every page, and **contrast** checks for the brand colors.

**Against a real Supabase (optional):** run `npx supabase start`, then set `SUPABASE_IT_URL`, `SUPABASE_IT_ANON_KEY`, and `SUPABASE_IT_SERVICE_KEY` from `npx supabase status` and run `npm test`. This exercises the app's data code, invites, and `/api/verify-human` through the real API. Never point it at production.

AI answers vary from run to run, so we spot-check the real model's answers by hand. Everything around the model is tested exactly.

## Design notes

- **The checklist stays in sync automatically.**
  - It updates whenever an account or access entry changes.
  - Tasks keep their status, assignee, note, and date.
  - When an issue is fixed, its task disappears only if it's still to-do, so completed work stays on record.
- **Deciding to remove someone isn't the same as removing them.** Setting a former officer to "Remove access" creates "Confirm {person} was removed from {service}". The flag stays until someone marks that done with a note.
- **Done means verified, in the database too.** A task can't be saved as done without a verification note.
- **Cloud saving is a diff.** After each change, only the rows that changed are written. If two officers edit the same item at once, the last save wins.
- **Invites are by email.** Genera doesn't send email. Invited officers join automatically when they sign in with Google using that address.
- **The human check is tied to the account.** The Turnstile token from the sign-in page is verified on the server after the Google redirect and recorded on the officer's profile. The agent requires it.
- **Smart Intake pauses** if the prompt-injection check flags the pasted notes. The officer can remove instruction-like text and retry, or add accounts by hand.

## Limitations

- **Nothing is verified automatically.** Genera doesn't connect to Instagram, Venmo, Google, or any other service. Flags, "done" marks, and the report reflect what officers entered.
- **AI answers can be wrong.** Every AI answer is labelled, and every change needs an officer's approval.
- **Officers don't see each other's edits live.** Reload to see what another officer changed.
- **The AI is limited by the free tier.** Each officer gets up to 50 AI requests a day, but the whole app shares Groq's free allowance, and only about one agent question per minute fits Groq's per-minute token limit.
- **The secret check is a pattern match.** It catches common forms ("password: …", "PIN is …") but not everything. Officers still shouldn't paste secrets.
- **Only clubs in the cloud can use the AI agent.** Demo mode is limited to this browser and uses built-in explanations.
- **The report is meant for desktop or PDF.** Its tables scroll sideways on phones.
