import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { savedJobIds } from '@/server/services/profile';
import { cachedJob } from '@/server/public';
import { JobCard } from '@/components/JobCard';
import { ListSkeleton } from '@/components/skeletons';
import { requestNow } from '@/server/clock';

export const metadata: Metadata = { title: 'Saved jobs', robots: { index: false } };

export default function SavedPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Saved jobs</h1>
      <Suspense fallback={<ListSkeleton count={3} />}>
        <Saved />
      </Suspense>
    </main>
  );
}

async function Saved() {
  const user = await requireUser('applicant', '/me/saved');
  const ids = await savedJobIds(user.id);
  const jobs = (await Promise.all(ids.toReversed().map((id) => cachedJob(id)))).filter((j) => j !== null);
  const now = await requestNow();
  if (jobs.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="font-medium">No saved jobs yet.</p>
        <p className="mt-1 text-sm text-muted">Tap &ldquo;Save for later&rdquo; on any job to keep it here.</p>
        <Link href="/jobs" className="btn btn-primary mt-4">
          Find jobs
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {jobs.map((j) => (
        <div key={j.id} className={j.status === 'closed' ? 'opacity-60' : ''}>
          {j.status === 'closed' && <p className="mb-1 text-xs font-medium text-danger">Closed</p>}
          <JobCard job={j} now={now} />
        </div>
      ))}
    </div>
  );
}
