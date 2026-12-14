# HireLoop: a job portal built with Next.js and MongoDB

Applicants search jobs, upload a PDF resume once, apply in one click and follow each application from **Applied → Shortlisted → Interview → Offer**. Recruiters create a company page, post jobs and move candidates through a pipeline.

**Live demo:** https://hireloop-eight-rho.vercel.app · one-click demo logins on the login page (the demo recruiter is read-only; sign up as a recruiter to try everything)

![Home page](docs/screenshots/home.png)

## Tech stack

| | |
|---|---|
| Framework | **Next.js 16** (App Router), React 19, TypeScript |
| Data | **MongoDB** with Mongoose (text index, aggregation, unique indexes, TTL indexes, **GridFS** for PDFs) |
| Server logic | **Server Components** read data; **Server Actions** change it (no separate API server) |
| Validation | **Zod** on every action (the browser is never trusted) |
| Rendering | **Cache Components / Partial Prerendering**: static shell instantly, data streamed in; public data cached with `'use cache'` + `cacheTag`, refreshed with `updateTag` |
| Styling | Tailwind CSS 4, light + dark mode, mobile-first |
| Testing | Vitest on a real in-memory MongoDB (28 tests), browser end-to-end run (Playwright) |
| Deploy | Vercel + MongoDB Atlas, GitHub Actions CI |

## Features

**Applicants**
- Search by keyword, city, work mode, job type, experience, minimum salary, skills and date posted; filters live in the URL (shareable, back button works); pagination
- Profile with skills and experience; **PDF resume upload** (2 MB max, checked by the file's content, not its name)
- Apply with an optional note: **one application per job**, enforced by a unique index, so a double click can't apply twice
- **Application timeline** with the date of each stage; withdraw while still in progress
- Save jobs for later; **in-app notifications** when a recruiter moves an application

**Recruiters**
- Company page; post, edit, close and reopen jobs
- Dashboard: applicants per stage for each job (one MongoDB aggregation)
- **Pipeline**: filter by stage, see matching skills highlighted, open the resume, move people forward, add private notes

**SEO**
- Job pages rendered on the server with per-job titles and descriptions
- **Google for Jobs structured data** (`JobPosting` JSON-LD) on every open job
- `sitemap.xml` with every open job, `robots.txt`, canonical URLs

## Security (the interesting part)

- **Sessions in the database**: the cookie holds a random token, MongoDB stores only its SHA-256 hash. "Log out everywhere" deletes them all. Cookie is `httpOnly`, `SameSite=Lax`, `Secure` in production.
- **Every Server Action checks the user itself.** Hidden buttons are not security.
- **Ownership is part of every query**, e.g. `{ _id: applicationId, recruiter: me }`. Another company's job or applicant answers "not found", so ids can't be probed.
- **Resumes** are served only to their owner or to a recruiter the person applied to, with `Content-Security-Policy: sandbox` so a PDF can't run as the site.
- **Stage changes are atomic**: the allowed-from check and the update are one `findOneAndUpdate`, so two recruiters can't race.
- Login rate limit stored in MongoDB (works across serverless instances); same message for "wrong password" and "no such email"; redirects after login only go to same-site paths.

## Screenshots

| Search with filters | Job page |
|---|---|
| ![Search](docs/screenshots/search.png) | ![Job](docs/screenshots/job.png) |
| **My applications** | **Recruiter dashboard** |
| ![Applications](docs/screenshots/applications.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| **Applicant pipeline** | **Mobile** |
| ![Pipeline](docs/screenshots/pipeline.png) | <img src="docs/screenshots/mobile.png" width="260" alt="Mobile"> |

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000 — no database needed: uses an in-memory MongoDB with demo data
```

To use your own MongoDB, copy `.env.example` to `.env.local` and set `MONGODB_URI`, then `npm run seed` once.

```bash
npm test           # 28 tests on an in-memory MongoDB
npm run typecheck
npm run build      # builds without a database: data is only read per request
```

## Project structure

```
src/
  app/                 pages (Server Components), actions.ts (all Server Actions), api/resumes (PDF download)
  components/          shared UI; forms.tsx (Field, SubmitButton)
  server/
    models.ts          Mongoose schemas + indexes
    services/          business rules: accounts, jobs, applications, profile (tested directly)
    session.ts         the Data Access Layer: getCurrentUser / requireUser
    public.ts          cached public reads ('use cache' + cacheTag)
    seed.ts            demo data
tests/                 Vitest suites
```

How each part works, in interview Q&A form: [HOW_IT_WORKS.md](HOW_IT_WORKS.md)

> Companies, jobs and people in the demo are made up.
