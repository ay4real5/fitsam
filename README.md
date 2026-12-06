# PEAKFORM: coach intake (phase 1)

The link for the coach's Instagram bio. People take a free 8-step assessment, and the coach sees it in a private dashboard and gets an email.

| Page | What it is |
|---|---|
| `/` | Landing page (the Instagram link) |
| `/start` | The assessment. Answers are kept on the phone if they close the tab |
| `/thanks` | Confirmation. Later: pick a plan and pay |
| `/coach` | Coach dashboard (password) |
| `/privacy` | UK GDPR notice |
| `/plan/<id>` | Their free starter week + packages (private link) |
| `/app` | **Client app**: today's workout, habits, check-in, progress, chat. Installable ("Add to Home Screen") |
| `/coach` | **Coach**: Today ("Needs you"), Leads, Clients, Squads, Live, Videos |
| `/app/squad` | Squad leaderboard, team goal, 👏 cheers |
| `/app/form` | Camera form check: counts reps, flags form (squats, push-ups). Runs on the phone; video is never uploaded |

**Notifications** (web push): the coach gets new leads, messages, check-ins and wins; clients get replies, live classes, and daily reminders (`/api/cron/daily`, run by Vercel Cron at 08:00 and 17:00 UTC, see `vercel.json`). On iPhone, push works once the app is on the Home Screen.

**AI drafts** (Claude): "Draft with AI" in a client's plan editor, and "Draft reply" on check-ins. The coach always edits and saves/sends; nothing goes to a client by itself. Needs `ANTHROPIC_API_KEY`.

To rebrand, change the name, colours and tagline in `src/lib/brand.ts` and the logo in `src/components/Logo.tsx`.
To add or change a question, edit `src/lib/questions.ts`. The form, the checks and the dashboard all follow it.

## Run locally
```
cp .env.example .env.local   # set COACH_PASSWORD
npm install
npm run dev                  # http://localhost:3000
```
Without Supabase keys, entries are saved to `.data/` (local testing only).

## Go live (Vercel)
1. **Supabase**: create a project in the London region. In the SQL Editor, run `supabase/schema.sql`, then `supabase/002_app.sql`, then `supabase/003_more.sql`. Copy the Project URL and the **secret** key.
2. **Resend**: create an API key. Before a domain is verified it only emails the Resend account's own address.
3. **Vercel**: import the repo and add `COACH_PASSWORD`, `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `COACH_EMAIL`, `SITE_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` and `ANTHROPIC_API_KEY`. Deploy.
4. Put the URL in the Instagram bio. Test it from the Instagram app itself.

## Roadmap
Payments (Stripe, code ready but switched off) · more form-check exercises
