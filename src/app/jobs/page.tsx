import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Suspense, useId } from 'react';
import { JobCard } from '@/components/JobCard';
import { SearchBar } from '@/components/SearchBar';
import { ListSkeleton } from '@/components/skeletons';
import { JOB_TYPE_LABEL, WORK_MODE_LABEL } from '@/lib/format';
import { JOB_TYPES, WORK_MODES } from '@/server/models';
import { cachedSearch } from '@/server/public';
import { normalizeSearch, type JobSearch } from '@/server/services/jobs';
import { requestNow } from '@/server/clock';

export const metadata: Metadata = {
  title: 'Search jobs',
  description: 'Search developer jobs by keyword, city, work mode, experience, salary and skills.',
  alternates: { canonical: '/jobs' },
};

export default function JobsPage({ searchParams }: PageProps<'/jobs'>) {
  // searchParams is per-request data, so everything that reads it streams in behind <Suspense>.
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="sr-only">Search jobs</h1>
      <Suspense fallback={<SearchSkeleton />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function SearchSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      <div className="card hidden h-96 animate-pulse bg-line/30 lg:block" />
      <ListSkeleton />
    </div>
  );
}

/** Build a /jobs URL that keeps the current filters and changes some of them. */
function jobsUrl(s: JobSearch, change: Partial<Record<keyof JobSearch, string | number | undefined>>) {
  const params = new URLSearchParams();
  const merged = { ...s, skills: s.skills?.join(','), ...change };
  for (const [k, v] of Object.entries(merged)) {
    if (v === undefined || v === '' || (k === 'page' && Number(v) === 1)) continue;
    params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `/jobs?${qs}` : '/jobs';
}

async function SearchResults({ searchParams }: { searchParams: PageProps<'/jobs'>['searchParams'] }) {
  const s = normalizeSearch(await searchParams);
  const result = await cachedSearch(s);
  const now = await requestNow();
  const active = [s.q, s.location, s.mode, s.type, s.exp, s.salary, s.posted, s.skills?.length].filter((v) => v !== undefined && v !== 0).length;

  return (
    <>
      <div className="mb-6">
        <SearchBar q={s.q} location={s.location} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <Filters s={s} active={active} />

        <section aria-labelledby="results-heading">
          <h2 id="results-heading" className="mb-4 text-sm text-muted" aria-live="polite">
            {result.total === 0 ? 'No jobs match these filters' : `${result.total} job${result.total === 1 ? '' : 's'} found`}
            {s.q && (
              <>
                {' '}
                for <strong className="text-fg">&ldquo;{s.q}&rdquo;</strong>
              </>
            )}
          </h2>
          {result.items.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="font-medium">Nothing here yet.</p>
              <p className="mt-1 text-sm text-muted">Try fewer filters or a different keyword.</p>
              <Link href="/jobs" className="btn mt-4">
                See all jobs
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {result.items.map((job) => (
                <JobCard key={job.id} job={job} now={now} />
              ))}
            </div>
          )}
          {result.pages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-3 text-sm">
              {s.page > 1 ? (
                <Link className="btn" href={jobsUrl(s, { page: s.page - 1 })} rel="prev">
                  ← Previous
                </Link>
              ) : (
                <span className="btn opacity-50" aria-disabled>
                  ← Previous
                </span>
              )}
              <span aria-current="page">
                Page {s.page} of {result.pages}
              </span>
              {s.page < result.pages ? (
                <Link className="btn" href={jobsUrl(s, { page: s.page + 1 })} rel="next">
                  Next →
                </Link>
              ) : (
                <span className="btn opacity-50" aria-disabled>
                  Next →
                </span>
              )}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}

/** Sync component so it can call useId(): ids must stay unique while Next.js keeps old pages mounted. */
function Filters({ s, active }: { s: JobSearch; active: number }) {
  const id = useId();
  return (
    <aside aria-label="Filters">
      <Form action="/jobs" className="card space-y-5 p-5">
        {/* keep the search box values when filters are applied */}
        {s.q && <input type="hidden" name="q" value={s.q} />}
        {s.location && <input type="hidden" name="location" value={s.location} />}
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Work mode</legend>
          <Radio name="mode" options={WORK_MODES.map((m) => [m, WORK_MODE_LABEL[m]])} value={s.mode} />
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Job type</legend>
          <Radio name="type" options={JOB_TYPES.map((t) => [t, JOB_TYPE_LABEL[t]])} value={s.type} />
        </fieldset>
        <div className="space-y-1">
          <label htmlFor={`${id}exp`} className="text-sm font-semibold">
            My experience (years)
          </label>
          <input id={`${id}exp`} name="exp" type="number" min={0} max={40} defaultValue={s.exp} placeholder="e.g. 0 for fresher" className="input" />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}salary`} className="text-sm font-semibold">
            Minimum salary
          </label>
          <select id={`${id}salary`} name="salary" defaultValue={s.salary ?? ''} className="input">
            <option value="">Any</option>
            {[300_000, 500_000, 800_000, 1_200_000, 2_000_000].map((v) => (
              <option key={v} value={v}>
                ₹{v / 100_000}+ LPA
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}skills`} className="text-sm font-semibold">
            Skills
          </label>
          <input id={`${id}skills`} name="skills" defaultValue={s.skills?.join(', ')} placeholder="react, node.js" className="input" aria-describedby={`${id}skills-hint`} />
          <p id={`${id}skills-hint`} className="text-xs text-muted">
            Comma separated. Jobs must list all of them.
          </p>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Posted</legend>
          <Radio name="posted" options={[['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days']]} value={s.posted ? String(s.posted) : undefined} />
        </fieldset>
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1">Apply filters</button>
          {active > 0 && (
            <Link href="/jobs" className="btn">
              Clear
            </Link>
          )}
        </div>
      </Form>
    </aside>
  );
}

function Radio({ name, options, value }: { name: string; options: string[][]; value?: string }) {
  return (
    <div className="space-y-1.5 text-sm">
      <label className="flex items-center gap-2">
        <input type="radio" name={name} value="" defaultChecked={!value} className="accent-brand" /> Any
      </label>
      {options.map(([v, label]) => (
        <label key={v} className="flex items-center gap-2">
          <input type="radio" name={name} value={v} defaultChecked={value === v} className="accent-brand" /> {label}
        </label>
      ))}
    </div>
  );
}
