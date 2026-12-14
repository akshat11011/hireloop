import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { PageSkeleton } from '@/components/skeletons';
import { JobForm } from '../JobForm';

export const metadata: Metadata = { title: 'Post a job', robots: { index: false } };

export default function NewJobPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewJob />
    </Suspense>
  );
}

async function NewJob() {
  const user = await requireUser('recruiter', '/recruiter/jobs/new');
  if (!user.companyId) redirect('/recruiter/company');
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Post a job</h1>
      {user.readOnly && <p className="mt-2 text-sm text-muted">The demo recruiter is read-only: publishing is turned off.</p>}
      <div className="card mt-6 p-6">
        <JobForm />
      </div>
    </main>
  );
}
