# ApplyTrack AI

Cloud-native, serverless job application tracker — **live at
https://applytrack-ai.vercel.app**
Code: https://github.com/nikharpatel12005/applytrack-ai

**Live:** Vercel hosting + Supabase Auth + Supabase Postgres (Row Level
Security) + real Gemini AI through Vercel Serverless Functions.
**Cost:** $0, free tier, no card. **No AWS** — the project deliberately uses
no IaaS and no server of its own.

## What it does

- Sign up / log in with Supabase Auth; each user sees only their own
  applications (Row Level Security: `auth.uid() = user_id`).
- Add / edit / delete / search / filter applications by status
  (Applied / Interview / Offer / Rejected), with deadlines.
- Dashboard: counts, status chart, upcoming deadlines, recent applications.
- **All 5 AI tools are real Gemini AI** (v3.6.0): Match Score, Skill Gap
  Analysis, Cover Letter, Interview Prep Questions, Smart Follow-up.
  Each one calls a Vercel Serverless Function (`api/match.js` or
  `api/ai.js`); if Gemini is unavailable it falls back to a keyword
  demo, honestly labelled "Demo — keyword-based".
- **Email reminders:** a scheduled cloud function checks every morning
  at 9am IST; if an application is still "Applied" 3+ days after
  applying, it emails one reminder per user via Resend. A repeat guard
  (`last_reminded_at`) stops the same application being re-emailed for
  7 days.
- **Resume upload:** PDF (max 5 MB) to a private Supabase Storage
  bucket called `resumes` — one folder per user.
- **Password:** show/hide eye button on the login page, and a real
  "Forgot Password?" flow — Supabase sends a reset link, the user sets
  a new password on `reset-password.html`.
- **Login pages:** real separate pages, no hidden sections — `index.html`
  (login), `dashboard.html`, `applications.html`, `ai.html`,
  `suggestions.html`, `profile.html`, `settings.html`,
  `reset-password.html`, sharing one `app.js` and `style.css`.
- Load sample data: Google / Microsoft / Amazon, for a new user with
  0 applications.
- Purple design (#6d28d9), mobile-friendly, dark mode in Settings.

## Verified live 2026-12-13

Checked against the live site on 2026-12-13 (all 8 HTML pages HTTP 200,
`app.js` live = v3.5.7 at the time of the check):

- **Real Gemini Match Score: 95–100/100 verified live.** POST
  `/api/match` returned HTTP 200, `source: "gemini"`, score 95 for a
  Google Software Engineer Intern description, and 100 in a later
  re-test. A browser screenshot also showed 95/100 with the
  "REAL AI • GEMINI" badge for Associate Software Engineer at
  Gateway Technolabs.
- **All 5 AI tools now real Gemini via `api/match.js` + `api/ai.js`
  (v3.6.0, built 2026-12-13, NOT yet uploaded/live — say so honestly).**
  The code is verified locally (syntax + stubbed headless tests); the
  live check still needs the real `GEMINI_API_KEY` in Vercel, which is
  already set for the Match Score function.
- **Email reminders function live on Vercel** with daily 9am IST cron
  (`vercel.json`: `30 3 * * *`) and v3.5.5 repeat guard (built, **not
  yet uploaded/live**). Unauthorised calls return 401; authorised calls
  return 200 counts. **Proof email to nikharpatel12005@gmail.com still
  pending** — the only stale test application belongs to a different
  login email, and Resend's free tier only sends to the Resend account
  owner's email unless a domain is verified. Proof needs a test
  application under nikharpatel12005@gmail.com, then the v3.5.5 file
  goes live (after running the `last_reminded_at` SQL).
- **Google / GitHub login:** the buttons call real Supabase OAuth
  (`signInWithOAuth`), but the providers are **not enabled in
  Supabase yet** — they need a Client ID + Secret from Google Cloud /
  GitHub first. Until then, email + password login works.
- **Resume upload UI ready;** it needs the private `resumes` bucket
  plus storage policies (SQL file prepared) before the first upload
  will succeed.
- **Logout fixed (v3.5.6):** `await signOut()` + leftover-session
  cleanup, then redirect to the login page.
- **View-password + Forgot Password working (v3.5.7),** verified live.
  The Supabase Site URL is `https://applytrack-ai.vercel.app` (an
  old localhost setting once sent reset links to `localhost:3000` —
  fixed 2026-12-13).

## Cloud service models — what we use

| Model | Full form | Do we use it? | Where in this project |
|---|---|---|---|
| **PaaS** | Platform as a Service | ✅ Yes — main one | **Vercel** (hosting + serverless functions) and **Supabase** (database + auth + storage). They give us the platform, we just build the app. |
| **SaaS** | Software as a Service | ✅ Yes | **Gemini AI** (AI as a service), **Resend** (email as a service, for reminders), **GitHub** (code hosting as a service). We just use the software, we don't build or manage it. |
| **FaaS** | Function as a Service | ✅ Yes | `api/match.js`, `api/ai.js` and `api/remind.js` — serverless functions that run only when called. This is a type of serverless / PaaS. |
| **BaaS** | Backend as a Service | ✅ Yes | **Supabase** again — it gives us a ready backend: database, login, and file storage, without writing backend server code. |
| **IaaS** | Infrastructure as a Service | ❌ No | We do **NOT** use it. No virtual machines, no servers to manage. That is the whole point — we skipped IaaS on purpose. |

**One-line viva answer:** "ApplyTrack AI is mainly **PaaS and SaaS**.
Vercel and Supabase are PaaS/BaaS, Gemini and Resend are SaaS, and the AI +
reminder functions are **FaaS (serverless)**. We use **no IaaS** — there is
no server or virtual machine to manage."

**Architecture**

```
Browser (phone / laptop)
   |
   v
Vercel — hosting + global CDN, auto-deploys from GitHub
   |  serverless functions: /api/match, /api/ai, /api/remind
   v
Supabase Auth — sign up / log in, passwords + sessions in the cloud
Supabase Postgres — applications table, Row Level Security
             (each user sees only their own rows)
Supabase Storage — resume PDFs, private bucket "resumes"
   |
   v
Gemini API — cloud AI for all 5 AI tools
Resend — cloud email, reminders only (daily 9am IST)
```

| Part | Cloud service | What the cloud does |
|---|---|---|
| Website hosting | Vercel (PaaS) | Hosts the site, serves it fast worldwide, auto-deploys from GitHub |
| Login | Supabase Auth | Sign up / log in, passwords, sessions — in the cloud |
| Database | Supabase Postgres | Applications saved in the cloud, not in the browser — any device |
| Security | Row Level Security | Each user can only see their own applications (`auth.uid() = user_id`) |
| Resume files | Supabase Storage | Resume PDFs stored privately in the cloud |
| AI features | Gemini API | The AI runs on Google's cloud; the app just calls it |
| Email reminders | Resend + Vercel Cron | One reminder email per user per day at 9am IST |
| Deployment | GitHub + Vercel | Push code → Vercel builds and deploys automatically (cloud CI/CD) |

**One-line pitch:** "ApplyTrack AI is a cloud-native, serverless job tracker — hosted on Vercel, with Supabase Auth, Postgres and Storage, and Gemini AI in the cloud. No server to buy or manage, $0 on free tier."

## Copy-paste resume block (only claims verified live)

```text
ApplyTrack AI — Live: applytrack-ai.vercel.app | GitHub: github.com/nikharpatel12005/applytrack-ai
- Built a cloud-native job tracker with Vercel (hosting/CDN), Supabase Auth + Postgres + Storage,
  and Gemini AI via serverless functions
- Real AI Match Score (95/100 verified live) using Gemini API through a Vercel Serverless Function,
  with API key secured in Vercel environment variables
- Row Level Security in Supabase — each user sees only their own applications
- Scheduled cloud email reminders (Vercel Cron + Resend) for applications still "Applied" after 3 days
- $0 cost, free tier, auto-deploys from GitHub on every push
```

Do NOT claim the reminder proof email, Google/GitHub login, or resume
upload as done — they are built but their final live proof is still
pending (see "Verified live" above).

## Setup (for the developer)

**Supabase** — project `applytrack-ai`
(`https://pfxyvktwgjhmhurtmohr.supabase.co`), table `applications`
with RLS policy "Users can see only their own applications"
(`auth.uid() = user_id`). Grants:
`grant select, insert, update, delete on table public.applications to anon, authenticated, service_role;`
Before v3.5.5 goes live, run once in SQL Editor:
`alter table public.applications add column if not exists last_reminded_at timestamptz;`
Settings: Authentication → Sign In / Providers → Email → turn OFF
"Confirm email" → Save; URL Configuration → Site URL =
`https://applytrack-ai.vercel.app`, Redirect URL =
`https://applytrack-ai.vercel.app/**` → Save.

**Vercel environment variables** (never in code, never in chat) —
`GEMINI_API_KEY` (Google AI Studio, free), `RESEND_API_KEY`
(Resend, free), `SUPABASE_SERVICE_ROLE_KEY` (Supabase Settings →
API, secret key — server-side only), `CRON_SECRET` (any random
string; without it `/api/remind` returns 401). The browser-safe
Supabase publishable key is in `app.js` — that one is safe to show.

**Deploy** — upload the files flat at the GitHub repo root
(`index.html`, `dashboard.html`, `applications.html`, `ai.html`,
`suggestions.html`, `profile.html`, `settings.html`,
`reset-password.html`, `app.js`, `style.css`, `vercel.json`),
**plus the `api/` folder** containing `api/match.js`, `api/ai.js`
and `api/remind.js`. Keep them inside `api/` on GitHub or Vercel
will not treat them as functions. Commit — Vercel auto-deploys in
about 30 seconds, then hard refresh (Ctrl+Shift+R).

**Run locally**
```bash
cd applytrack-ai
python -m http.server 8000
# open http://127.0.0.1:8000
```

## Version history (short)

- **v3.3** — real separate HTML pages (no hidden views); **v3.3.1** —
  login icon padding fix.
- **v3.4–v3.4.4** — serverless Gemini Match Score (`api/match.js`),
  ListModels discovery, skips TTS/audio/image models.
- **v3.5–v3.5.5** — email reminders (`api/remind.js`, daily 9am IST
  cron, Resend); v3.5.5 adds the 7-day repeat guard and removes
  diagnostic fields.
- **v3.5.6** — logout fix (`await signOut()`).
- **v3.5.7** — view-password eye button, real Forgot Password flow,
  real Google/GitHub OAuth buttons (providers not enabled yet).
- **v3.6.0** — all 5 AI tools real Gemini (`api/ai.js`: Skill Gap,
  Cover Letter, Interview Questions, Smart Follow-up), each with an
  honest keyword demo fallback.
