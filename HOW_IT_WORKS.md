# How HireLoop works: explained for interviews

Each section is a question you might be asked, with a short answer first and details after.

---

## 1. "Why Next.js and not a separate Express API like your other project?"

**Short answer:** It's one app, so the server code sits next to the pages. Pages read MongoDB directly in **Server Components**, and forms call **Server Actions**. There's no REST API to design, no fetch code and no CORS.

- ShopNest (my other project) is classic MERN: React talks to an Express API. That's the right shape when several clients (web + mobile) share an API.
- HireLoop has one web client, so Next.js removes a whole layer. The only route handler is `/api/resumes/[id]`, because a PDF download needs a real URL.
- The business rules still live in plain functions (`src/server/services/*`). Actions are thin wrappers, and tests call the services directly.

## 2. "What's the difference between a Server Component and a Client Component?"

**Short answer:** Server Components run only on the server and send HTML. They can `await` the database and ship no JavaScript. Client Components (`'use client'`) also run in the browser, for state and event handlers.

- Server: the job page, the search results, the dashboard table.
- Client: forms that show errors (`useActionState`), the Save button (`useOptimistic`), Withdraw with a confirm step.
- Rule I followed: keep the data work on the server. Client components receive plain objects (DTOs) and never Mongoose documents, so no hidden fields leak (`src/server/dto.ts`).

## 3. "How do Server Actions work, and are they secure?"

**Short answer:** A `'use server'` function becomes a POST endpoint that Next.js creates. The browser calls it like a function. **Anyone can call it with any arguments**, so every action checks the user and validates its input.

```ts
export async function moveStageAction(applicationId: string, next: Stage) {
  const user = await requireUser('recruiter');          // who is calling?
  await moveStage(user.id, applicationId, next);       // service checks ownership + rules
  refresh();                                           // re-render the page with new data
}
```

- Input goes through **Zod**. Errors come back as `{ fields: { email: '...' } }`, and the form shows them next to each field.
- CSRF: Next.js compares the `Origin` header with the host for every action. The session cookie is also `SameSite=Lax`.
- Forms work before JavaScript loads, because a `<form action={serverAction}>` is a real form.

## 4. "How does login work?"

**Short answer:** It uses database sessions. On login I create a random 32-byte token, put it in an `httpOnly` cookie, and store **only its SHA-256 hash** in MongoDB.

- If the database leaks, the hashes can't be used as cookies.
- Logout deletes the session. **"Log out everywhere"** deletes all of the user's sessions. That's hard to do with a plain JWT, which stays valid until it expires.
- Expired sessions are removed by a **TTL index** (`expireAfterSeconds: 0`). The lookup also checks expiry with the database clock (`$$NOW`), because the TTL sweeper runs only once a minute.
- Passwords are hashed with bcrypt. For an unknown email I still compare against a dummy hash, so both cases take the same time, and both return "Wrong email or password".
- Rate limit: failed logins are stored in a collection with a 15-minute TTL, at most 8 per email. It's stored in MongoDB (not memory) because Vercel runs many separate instances.
- `getCurrentUser()` is wrapped in React's `cache()`, so a page with five components that need the user makes one database lookup.

## 5. "How do you stop a recruiter from seeing another company's applicants?"

**Short answer:** The owner is part of every query, not a separate check.

```ts
Application.findOneAndUpdate(
  { _id: applicationId, recruiter: recruiterId, status: { $in: allowedFrom } },
  { $set: { status: next }, $push: { history: { status: next, at: new Date() } } },
)
```

- If it's not your application, the query matches nothing and the answer is **not found**, the same as for an id that doesn't exist. Ids can't be probed.
- I store `recruiter` on each application (copied from the job) so this check needs no join.
- A test removes the `recruiter` condition and checks that the test suite fails. I did this "mutation check" to prove the tests actually guard it.

## 6. "How do the application stages work?"

**Short answer:** It's a small state machine. A map lists which stage can follow which, and the database update only matches if the current stage is allowed.

```ts
applied → shortlisted | rejected
shortlisted → interview | rejected
interview → offer | rejected
offer, rejected, withdrawn → (final)
```

- The check and the write are **one atomic query**. If two recruiters click at the same time, only one update matches.
- Every change is pushed to `history` with a date, which drives the applicant's timeline.
- Each move creates a **notification** for the applicant (the 🔔 count in the header).
- The applicant can withdraw only from applied, shortlisted or interview.

## 7. "How do you prevent duplicate applications?"

**Short answer:** A **unique compound index** on `(job, applicant)`. The database refuses the second insert even if two requests arrive at the same moment. I catch error code `11000` and show "You have already applied".

- Checking "does it exist?" and then inserting has a race window. The unique index has none.
- A test fires two `apply()` calls with `Promise.allSettled` and expects exactly one success.

## 8. "How are resumes stored and protected?"

**Short answer:** In MongoDB **GridFS**, which splits a file into chunks. They're served by `/api/resumes/...` only to the owner or to a recruiter who received an application with that file.

- The type is checked by the first bytes (`%PDF-`), not the file name or the browser's type. A `.pdf` that is really HTML is rejected.
- 2 MB limit, checked in the browser for a fast message and again on the server, where it counts.
- Each application keeps the resume **as it was when they applied**. Uploading a new resume doesn't change old applications, and the old file is kept while an application uses it.
- Response headers: `Content-Security-Policy: sandbox` (a PDF can't run scripts as the site), `nosniff`, `Cache-Control: private, no-store`.
- Why GridFS and not S3/Cloudinary? It needs no extra account and keeps access control in one place. At scale I'd move files to object storage and serve them with short-lived signed URLs.

## 9. "How does search work?"

**Short answer:** It uses a MongoDB **text index** with weights (title 10, skills 6, description 1), sorted by relevance, plus exact filters that use normal indexes.

- Skills: `{ skills: { $all: [...] } }`, so the job must have every chosen skill. Skills are stored in lowercase without duplicates.
- Experience: "I have 1 year" matches jobs where `experienceMin ≤ 1 ≤ experienceMax`.
- City search escapes regex characters, so typing `.*` can't match everything.
- Filters are in the URL (`/jobs?q=react&mode=remote`): shareable, the back button works, and the form works without JavaScript. Bad URL values are dropped instead of crashing the page (`.catch(undefined)` in the Zod schema).
- Pagination uses `skip`/`limit` with a stable sort (`createdAt`, then `_id`), so no job appears on two pages.
- "Popular skills" is an aggregation: `$unwind` skills → `$group` with count → `$sort`.

## 10. "How does rendering and caching work?"

**Short answer:** It uses **Partial Prerendering**. Each page has a static shell (header, headings, skeletons) that is built at build time and shows instantly. Anything that needs the request (cookies, the URL, the database) streams into `<Suspense>` boundaries.

- The build output shows every page as `◐ Partial Prerender`. The build needs **no database**, and CI checks that.
- Public data (search, job pages, skills) is cached with `'use cache'`, tagged `jobs`.
- When a recruiter posts or edits a job, the action calls `updateTag('jobs')`, so the next search shows it straight away. The E2E test checks this.
- Per-user data (applications, notifications) is never in that cache. It's read fresh, and actions call `refresh()` to re-render.
- Database calls start with `io()`, which tells Next.js "this is per-request I/O, don't bake it into the prerender". Times like "3 days ago" use one `requestNow()` per request.

## 11. "What about SEO?"

**Short answer:** Job pages are rendered on the server with their own `<title>` and description (`generateMetadata`), a canonical URL, and **JobPosting structured data** that Google for Jobs reads.

- `sitemap.xml` lists every open job and is built per request (`connection()`), so it's always current.
- Closed jobs get `noindex` and no JSON-LD.
- JSON-LD escapes `<`, so text from the database can't close the `<script>` tag (an XSS trick).
- Private pages (`/me`, `/recruiter`) are blocked in `robots.txt` and marked `noindex`.

## 12. "How did you test it?"

- **28 Vitest tests** call the real services against an **in-memory MongoDB** (no mocks of the database). They cover:
  - login rules, sessions and rate limiting
  - search filters and pagination
  - who can see or change what
  - stage rules and duplicate applications
  - upload checks and demo seeding
- **Mutation checks:** I removed the ownership condition and the resume access check, one at a time, and the tests failed each time.
- **Browser end-to-end run** (Playwright + Edge) covers about 30 steps:
  - register → upload → apply as an applicant
  - post a job → move stages → private note as a recruiter
  - notification, withdraw, close job
  - another recruiter gets 404
  - log out everywhere
  - an open-redirect attempt
  - mobile layout
- CI (GitHub Actions) runs lint, type check, tests and build, then starts the production server and smoke-tests it.

## 13. "What would you add next?"

- Email notifications (a queue + a provider like Resend) alongside the in-app ones
- Object storage with signed URLs for resumes; virus scanning
- Cursor pagination for very large result sets; Atlas Search for typo-tolerant search
- Interview scheduling and team accounts (several recruiters per company)
