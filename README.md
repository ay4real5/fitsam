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
| `/coach` | **Coach**: Today ("Needs you"), Leads, Clients, Videos |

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
1. **Supabase**: create a project in the London region. In the SQL Editor, run `supabase/schema.sql`, then `supabase/002_app.sql`. Copy the Project URL and the **secret** key.
2. **Resend**: create an API key. Before a domain is verified it only emails the Resend account's own address.
3. **Vercel**: import the repo and add `COACH_PASSWORD`, `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `COACH_EMAIL` and `SITE_URL`. Deploy.
4. Put the URL in the Instagram bio. Test it from the Instagram app itself.

## Roadmap
2. Payments (Stripe) on `/thanks` · 3. Workout video library and programmes · 4. AI-drafted plans the coach approves · 5. Live sessions
