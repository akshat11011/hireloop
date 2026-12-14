# HireLoop: job portal (full-stack Next.js + MongoDB), progress

On "resume where you left": continue from the first unchecked item.
Rules: no fabricated claims on the CV; no `Co-Authored-By: Claude` lines in commits; secrets only in .env / host dashboards, never in chat.

## Phase 0: Plan
- [x] Plan approved by user (HireLoop: applicant + recruiter roles, Next.js 16 Server Components/Actions, GridFS resumes, in-app notifications instead of email)

## Phase 1: Build
- [x] Auth with roles: database sessions (hashed token, httpOnly cookie), log out everywhere, login rate limit in MongoDB
- [x] Recruiter: company profile, post / edit / close jobs, dashboard (aggregation), pipeline with stages + private notes
- [x] Applicant: profile, PDF resume (GridFS, magic-byte check), apply (unique index), timeline, withdraw, saved jobs
- [x] Search: text index + filters in URL, pagination; SEO job pages (metadata, JobPosting JSON-LD, sitemap, robots)
- [x] In-app notifications on stage change
- [x] Tests: 28 Vitest on in-memory MongoDB (+ 2 mutation checks), ~30-step Playwright/Edge E2E, production smoke test

## Phase 2: Ship
- [x] CI workflow, README with screenshots, HOW_IT_WORKS.md
- [x] GitHub repo github.com/akshat11011/hireloop pushed; CI green (run 49324730177)
- [x] Vercel deploy: https://hireloop-eight-rho.vercel.app (Atlas db `hireloop`, seeded)
- [x] Live test (browser: search, JSON-LD, demo logins, read-only recruiter, resume access 404 for strangers, log out everywhere) + README live link

## Phase 3: CVs
- [x] MERN CV: MERN/CV/Akshat_Pandey_MERN_Stack_CV.html + .pdf (1 page, ShopNest + HireLoop only)
- [x] React Native CV: Oolka/CV (mobile-only FinTrack + ChatWave); both CV summaries generic; all links checked 200
