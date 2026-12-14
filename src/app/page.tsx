import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { SearchBar } from '@/components/SearchBar';
import { JobCard } from '@/components/JobCard';
import { ListSkeleton } from '@/components/skeletons';
import { cachedSearch, cachedSkills, cachedStats } from '@/server/public';
import { requestNow } from '@/server/clock';

export default function HomePage() {
  return (
    <main>
      {/* Static: part of the prerendered shell, shows instantly. */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Find a developer job you&apos;ll love</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
            Search by skill, city and salary. Apply with your resume and follow every application from &ldquo;Applied&rdquo; to &ldquo;Offer&rdquo;.
          </p>
          <div className="mx-auto mt-8 max-w-3xl text-left">
            <SearchBar />
          </div>
          <Suspense fallback={<p className="mt-6 h-5" />}>
            <Stats />
          </Suspense>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_280px]">
        <section aria-labelledby="latest">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="latest" className="text-xl font-semibold">
              Latest jobs
            </h2>
            <Link href="/jobs" className="text-sm font-medium text-brand hover:underline">
              See all jobs →
            </Link>
          </div>
          <Suspense fallback={<ListSkeleton count={4} />}>
            <LatestJobs />
          </Suspense>
        </section>
        <aside className="space-y-6">
          <section className="card p-5" aria-labelledby="popular-skills">
            <h2 id="popular-skills" className="font-semibold">
              Popular skills
            </h2>
            <Suspense fallback={<div className="mt-3 h-24 animate-pulse rounded bg-line/50" />}>
              <PopularSkills />
            </Suspense>
          </section>
          <section className="card p-5">
            <h2 className="font-semibold">Hiring?</h2>
            <p className="mt-1 text-sm text-muted">Post jobs, review resumes and move candidates through your pipeline.</p>
            <Link href="/register?role=recruiter" className="btn mt-4 w-full">
              Create a recruiter account
            </Link>
          </section>
        </aside>
      </div>
    </main>
  );
}

// Database reads happen per request (after connection()), then come from the 'use cache' layer.
async function Stats() {
  await connection();
  const s = await cachedStats();
  return (
    <p className="mt-6 text-sm text-muted">
      <strong className="text-fg">{s.openJobs}</strong> open jobs from <strong className="text-fg">{s.companies}</strong> companies
    </p>
  );
}

async function LatestJobs() {
  await connection();
  const { items } = await cachedSearch({ page: 1 });
  const now = await requestNow();
  return (
    <div className="space-y-3">
      {items.slice(0, 6).map((job) => (
        <JobCard key={job.id} job={job} now={now} />
      ))}
    </div>
  );
}

async function PopularSkills() {
  await connection();
  const skills = await cachedSkills();
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {skills.map(({ skill, count }) => (
        <li key={skill}>
          <Link href={`/jobs?skills=${encodeURIComponent(skill)}`} className="chip hover:bg-brand hover:text-brand-fg">
            {skill} <span className="ml-1 text-muted">{count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
