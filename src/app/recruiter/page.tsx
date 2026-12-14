import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { recruiterDashboard } from '@/server/services/jobs';
import { PageSkeleton } from '@/components/skeletons';
import { formatDate, STAGE_TEXT } from '@/lib/format';
import type { Stage } from '@/server/models';
import { JobStatusButton } from './JobStatusButton';

export const metadata: Metadata = { title: 'Recruiter dashboard', robots: { index: false } };

export default function RecruiterPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

const COLUMNS: Stage[] = ['applied', 'shortlisted', 'interview', 'offer', 'rejected'];

async function Dashboard() {
  const user = await requireUser('recruiter', '/recruiter');
  if (!user.companyId) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
        <p className="mt-2 text-muted">First, tell applicants about your company. Then you can post jobs.</p>
        <Link href="/recruiter/company" className="btn btn-primary mt-6">
          Create company profile
        </Link>
      </main>
    );
  }
  const { jobs, totals, openJobs } = await recruiterDashboard(user.id);
  // still moving through the pipeline (no decision yet)
  const inProgress = (totals.applied ?? 0) + (totals.shortlisted ?? 0) + (totals.interview ?? 0);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Link href="/recruiter/jobs/new" className="btn btn-primary">
          + Post a job
        </Link>
      </div>
      {user.readOnly && (
        <p role="status" className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-sm">
          You&apos;re using the <strong>read-only demo recruiter</strong>. Look around freely; changes are turned off. Sign up as a recruiter to try posting
          jobs and moving candidates.
        </p>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Open jobs', openJobs],
          ['In progress', inProgress],
          ['In interview', totals.interview ?? 0],
          ['Offers made', totals.offer ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="card p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Your jobs</h2>
      {jobs.length === 0 ? (
        <p className="card p-8 text-center text-muted">No jobs yet. Post your first one!</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Your jobs and how many applicants are at each stage</caption>
            <thead className="border-b border-line text-left text-muted">
              <tr>
                <th scope="col" className="p-3 font-medium">
                  Job
                </th>
                {COLUMNS.map((s) => (
                  <th key={s} scope="col" className="p-3 text-right font-medium">
                    {STAGE_TEXT[s]}
                  </th>
                ))}
                <th scope="col" className="p-3 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <th scope="row" className="p-3 text-left font-normal">
                    <Link href={`/recruiter/jobs/${j.id}`} className="font-semibold hover:text-brand">
                      {j.title}
                    </Link>
                    <p className="text-xs text-muted">
                      {j.location} · posted {formatDate(j.createdAt)}
                    </p>
                  </th>
                  {COLUMNS.map((s) => (
                    <td key={s} className={`p-3 text-right tabular-nums ${j.stages[s] ? '' : 'text-muted'}`}>
                      {j.stages[s] ?? 0}
                    </td>
                  ))}
                  <td className="p-3">
                    <JobStatusButton jobId={j.id} status={j.status} disabled={user.readOnly} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
