# InterviewIQ

AI mock-interview platform for students.

- **Frontend** (`src/`): React 18 + Vite + React Router + Recharts + lucide-react. Sign-up and login use **Supabase Auth**.
- **Backend** (`server/`): Node.js + Express 5. Stores data in **Supabase Postgres**, verifies Supabase login tokens, and runs the AI interviewer (Claude).

Requires **Node.js 20.12+**. Use **Chrome or Edge** for voice answers (Web Speech API); other browsers fall back to typing.

## Setup

1. **Install:** `npm run install:all`
2. **Keys:** copy `.env.example` → `.env` (public Supabase URL + publishable key for the browser) and `server/.env.example` → `server/.env` (Supabase secret key, optional `DEEPSEEK_API_KEY` or `ANTHROPIC_API_KEY`).
3. **Database:** in the Supabase dashboard open **SQL Editor → New query** and run each file in [`supabase/migrations/`](supabase/migrations) in order (paste, then **Run**): `…_init.sql` creates the `profiles` and `sessions` tables with Row Level Security, `…_grants.sql` gives the API full access and logged-in users read access to their own rows, and `…_read_only_clients.sql` removes direct write access on databases set up before that change.
4. **Auth settings** (Supabase dashboard → Authentication → URL Configuration): set **Site URL** to where the app runs (`http://localhost:5173` in development) and add `http://localhost:5173/**` under **Redirect URLs** (plus your live address later, e.g. `https://your-app.com/**`). Email confirmation and password-reset links then come back to the right page.
5. **Run:** `npm run dev:all` → API on :4000, app on http://localhost:5173 (Vite proxies `/api` to the API).

Click **"Try the demo account"** on the login page to explore with sample data. The API creates that account in Supabase Auth on first use.

| Script | What it does |
| --- | --- |
| `npm run dev` / `npm run server` | Run only the frontend / only the API (with auto-reload) |
| `npm run db` | Read-only summary of the Supabase data (`-- profiles`, `-- sessions`, `-- auth` for details) |
| `npm test` | API tests (in-memory store, fake tokens and fake AI servers: never touch Supabase, DeepSeek or Claude) |
| `npm run build && npm start` | Production: the API server also serves the built app from `dist/` on port 4000 |

## How auth works

1. The browser signs up / logs in with `supabase-js` using the **publishable** key. New accounts must confirm their email (Supabase default), unless you turn off "Confirm email" under Authentication → Sign In / Providers → Email.
   - **Email limits:** Supabase's built-in email service sends only ~2 emails per hour and only to members of your Supabase team. Fine for testing, not for real users. Either turn off "Confirm email" while developing, or connect your own email provider under Authentication → Emails → SMTP Settings (e.g. Resend, Brevo, SendGrid) and then raise the limit under Authentication → Rate Limits. Sign-up and reset errors tell the user which limit was hit; the exact Supabase error code is logged in the browser console.
   - **Forgot password:** "Forgot?" on the login page (`/forgot-password`) asks Supabase to email a reset link. The link opens `/reset-password`, where the user picks a new password and stays logged in. Expired or reused links show a "Link expired" page with a button to request a new one. If Supabase sends the link to the home page instead (reset URL not on the Redirect URLs list), the app still forwards the user to `/reset-password`.
2. Every API request sends the Supabase access token as `Authorization: Bearer <token>`.
3. The API verifies the token's signature against the project's public keys (`SUPABASE_JWKS_URL`), with no round trip to Supabase, then loads the user's profile (creating it on first login from the name/university given at sign-up).
4. The API reads and writes the database with the **secret** key and always filters by the logged-in user. Row Level Security is still on, so the publishable key alone can only ever reach a user's own rows.

## AI: DeepSeek, Claude or offline

Put **one** key in `server/.env`, never in the root `.env` (that one is bundled into the browser). The dev server restarts by itself when you save the file. Check which provider is active at http://localhost:4000/api/health.

| `server/.env` | Behaviour |
| --- | --- |
| `DEEPSEEK_API_KEY` set | DeepSeek (`deepseek-flash` by default; `DEEPSEEK_MODEL=deepseek-v4-pro` for the larger model). Questions, follow-ups and CV skills run without thinking for speed; grading and reports use light thinking. |
| `ANTHROPIC_API_KEY` set | Claude (`claude-opus-5-5` by default, change with `CLAUDE_MODEL`). Uses structured outputs and the server-side refusal fallback. |
| neither, or `AI_PROVIDER=mock` | Built-in keyword evaluator and static question bank. Works offline and costs nothing. |

If both keys are set, Claude is used unless `AI_PROVIDER=deepseek`. Both providers share the same prompts (`server/src/ai/engine.js`); each provider file (`claude.js`, `deepseek.js`) only makes the API call. DeepSeek's JSON mode doesn't enforce a structure, so the expected format and an example are included in the prompt, and every answer is checked and repaired before use.

If an AI call fails (network, rate limit, refusal, empty DeepSeek balance, malformed answer), that one step falls back to the offline evaluator and the server logs a warning, so an interview never gets stuck. Measurable scores (speaking pace, filler words, pauses, report averages) are computed in code, not by the model. Speech metrics are measurable indicators, **not** a scientific measurement of confidence.

## API

All routes are under `/api` and need a Supabase access token, except `POST /auth/demo` and `GET /health`.

| Method & path | Purpose |
| --- | --- |
| `POST /auth/demo` | Returns `{ session: { access_token, refresh_token } }` for the demo account |
| `GET /auth/me` | Current user's profile |
| `PATCH /users/me` | Update profile (name, headline, bio, targetRole, interests, skills; `cv: null` removes the CV) |
| `POST /users/me/cv` | Upload CV (`multipart/form-data`, field `cv`; PDF/DOCX/TXT, max 5 MB). Text is extracted and stored in `profiles.cv_text`; returns `{ user, detectedSkills }` |
| `GET /sessions`, `GET /sessions/:id`, `PUT /sessions/:id`, `DELETE /sessions/:id` | Interview sessions (users only see their own) |
| `POST /interviews/questions` | Generate questions (`roleId, mode, count, difficulty, useCv`) |
| `POST /interviews/follow-up` | `{ followUp: string \| null }` |
| `POST /interviews/evaluate` | Score one answer |
| `POST /interviews/report` | Build the final report |
| `GET /health` | Status and which AI provider is active |

Limits: 30 demo logins per 15 minutes per IP, 300 AI calls per hour per user (in-memory; use a shared store if you run several server instances).

## Where things live

| Module | Files |
| --- | --- |
| 1. Student Profile | `pages/auth/*`, `pages/Profile.jsx`, `context/AuthContext.jsx`, `services/supabase.js` · `server/src/lib/auth.js`, `routes/users.js`, `lib/cv.js` |
| 2. AI Interviewer | `pages/interview/*`, `services/aiService.js` · `server/src/routes/interviews.js`, `server/src/ai/` (`engine.js` prompts, `deepseek.js`, `claude.js`, `mock.js`) |
| 3. Voice Interview | `hooks/useSpeechRecognition.js`, `hooks/useAudioRecorder.js`, `hooks/useSpeechSynthesis.js` (runs in the browser) |
| 4. Answer Evaluation | `server/src/ai/*` (`evaluateAnswer`), `pages/Report.jsx` |
| 5. Communication Analysis | `utils/speechAnalysis.js` (browser) · copy in `server/src/data/speech.js` |
| 6. Improvement Dashboard | `pages/Dashboard.jsx`, `pages/Progress.jsx`, `pages/History.jsx` · `server/src/routes/sessions.js` |
| Database | `supabase/migrations/*.sql` (schema), `server/src/store/supabase.js` (queries), `server/src/store/memory.js` (tests) |

## Notes

- Never put the Supabase **secret** key in the root `.env` or any `VITE_` variable: those are bundled into the browser.
- A few lists exist on both sides and must be kept in sync: job roles (`src/data/constants.js` and `server/src/data/roles.js`), the question bank and the speech helpers.
- Audio recordings stay in the browser and are not uploaded; only transcripts and metrics are saved. The CV file itself is not stored, only its extracted text.
- `.doc` (old Word format) uploads are accepted but not parsed; use PDF or DOCX for skill detection.
- Deleting a user in Supabase (Authentication → Users) also deletes their profile and interviews.
