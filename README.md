# HireLens — AI Job & Internship Portal

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/subhranshu28-tech/hirelens)

A full-stack campus hiring portal for **students**, **recruiters** and a **placement cell**. Roles are matched on evidence (skills + profile + job description), and every score comes with a reason and a list of gaps to close.

Built with React + Vite + Tailwind CSS on the front end, and a zero-dependency Node HTTP API on top of SQLite (`node:sqlite`). AI features work **offline by default**, with optional support for any OpenAI-compatible model.

---

## What's inside

### Students
- Browse and filter jobs/internships (type, work mode, location, skills, keyword).
- **Match score 0–100** per role with a breakdown: skill coverage, requirement overlap, profile strength — plus matched/missing skills.
- Application tracker with pipeline stages (applied → reviewing → shortlisted → interview → offer → hired).
- **AI cover letter** grounded in your profile, editable before sending.
- **AI resume review**: structure, quantified impact, action verbs, keyword gaps.
- **Interview prep**: role-specific behavioural + technical questions with answer hints.
- Profile builder with skill chips, resume text (paste or upload `.txt`/`.md`) and live strength meter.

### Recruiters
- Dashboard with live roles, pending approvals, applicants and shortlist counts.
- Post a role manually **or paste a description and auto-fill** title, type, location, salary/stipend, experience and skills.
- Applicants ranked by match score, filterable by posting and stage.
- Candidate drawer with skills, cover letter, match reason, and one-click stage changes.
- Close/reopen postings; submissions go through placement-cell review.

### Placement cell (admin)
- Approval queue for new postings (approve / reject / restore).
- Funnel analytics, monthly applications chart, most competitive roles.
- People directory with role filters and application counts.
- Full posting moderation and activity feed.

---

## Quick start

```bash
pnpm install
pnpm seed          # create demo data (SQLite in ./data)
pnpm dev           # API on :8787 + Vite on :5173
```

Open **http://localhost:5173**.

Production:

```bash
pnpm build
pnpm start         # serves ./dist + API on :8787
```

Reset the database at any time:

```bash
pnpm seed -- --force
```

### Demo accounts

Password for every account: **`Demo@1234`**

| Role | Email | Notes |
| --- | --- | --- |
| Student | `aarav@student.dev` | Frontend profile, 4 applications |
| Student | `diya@student.dev` | Data analyst profile, 6 applications |
| Recruiter | `priya@nimbuslabs.dev` | Nimbus Labs |
| Recruiter | `tara@cloudkite.dev` | CloudKite |
| Admin | `admin@hirelens.dev` | Placement cell |

The login screen also has one-tap demo buttons.

---

## Deploy to Render

The repo ships a [`render.yaml`](render.yaml) blueprint. After pushing to GitHub, open:

<https://render.com/deploy?repo=https://github.com/subhranshu28-tech/hirelens>

Render runs `pnpm install --frozen-lockfile && pnpm build`, starts `pnpm start`, and health-checks `/api/health`.

No database setup is needed: on first boot the server creates `data/hirelens.db` and seeds the demo data automatically. Free instances have an ephemeral filesystem, so data resets whenever the service restarts — fine for a demo. To keep data, attach a Render disk and point `DATA_DIR` (or `DB_PATH`) at it.

`COOKIE_SECURE=1` is already set in the blueprint. To switch AI features to a hosted model, add `OPENAI_API_KEY`, `OPENAI_BASE_URL` and `OPENAI_MODEL` in the Render dashboard.

---

## AI: how it works

**Default engine (no key, no network)**

1. **Skill coverage** — job skill list vs. your skills and resume text, with alias normalisation (`js` → `javascript`, `k8s` → `kubernetes`, …).
2. **Requirement overlap** — IDF-weighted coverage of the job's 45 most distinctive terms by your profile text.
3. **Profile strength** — small nudge for completeness (max 5 points).
4. `score = 70% skills + 25% overlap + 5% completeness`, clamped to 4–98, with a written summary that matches the band.

Cover letters, resume reviews, interview questions and JD parsing are generated locally with templates + rules, so the demo always works offline.

**Optional LLM**

Set any OpenAI-compatible endpoint and the same features switch to model output, falling back to the local engine on error:

```bash
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1   # or a local/proxy endpoint
OPENAI_MODEL=gpt-4o-mini
```

`AI_DISABLED=1` forces the local engine. Responses are JSON-mode and tightly scoped to the candidate profile and job — no invented experience in the fallback path.

---

## Tech & structure

```
server/
  index.js      HTTP API + router (no framework)
  db.js         schema, connection, JSON helpers
  auth.js       scrypt passwords, session cookies, throttling
  ai.js         matching engine, generators, LLM adapter, JD parser
  seed.js       demo users / jobs / applications
  serve.js      production static server
src/
  pages/        Landing, Jobs, JobDetail, Dashboard, Profile, Recruiter, Admin, Login, Register
  components/   Header/Footer, JobCard, AI panels, UI kit (modal, toasts, score ring…)
  lib/          API client, auth context, types, formatting
```

- **DB**: SQLite via Node's built-in `node:sqlite` — no native build step.
- **Auth**: scrypt password hashes, opaque session tokens in an `HttpOnly`, `SameSite=Lax` cookie (30 days), login throttling.
- **Roles**: `student`, `recruiter`, `admin`, enforced on every mutating route.
- **Validation**: job ownership, status transitions, duplicate applications, profile requirements.

### API surface

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` · `/login` · `/logout` | Session auth |
| GET | `/api/me` | Current user + profile + AI provider |
| PUT | `/api/profile` | Update profile |
| GET | `/api/jobs` | Search/filter (role-aware); `sort=match` for students |
| GET/POST/PATCH/DELETE | `/api/jobs/:id` | Detail, create, edit, delete |
| POST | `/api/jobs/:id/apply` | Apply (stores match snapshot) |
| GET | `/api/jobs/:id/applicants` | Recruiter applicant list |
| GET/PATCH | `/api/applications/mine`, `/api/applications/:id` | Tracker + stage changes |
| GET | `/api/dashboard` · `/api/recruiter/applications` | Role dashboards |
| POST | `/api/ai/match` · `/cover-letter` · `/resume-review` · `/interview` · `/parse-job` | AI features |
| GET | `/api/admin/overview` · `/api/admin/users` | Placement-cell analytics |
| PATCH | `/api/admin/jobs/:id` | Approve / reject / close |

---

## Notes & limits

- This is a demo: email verification, password reset, file storage and payments are intentionally out of scope.
- Resume upload reads **plain text** (`.txt`, `.md`); PDF/DOCX parsing is not included.
- SQLite is fine for a single instance; swap in Postgres for real deployments.
- All seeded companies, people and roles are fictional.
