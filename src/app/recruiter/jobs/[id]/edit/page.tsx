import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { recruiterJob } from '@/server/services/jobs';
import { notFoundOnUserError } from '@/server/errors';
import { PageSkeleton } from '@/components/skeletons';
import { JobForm } from '../../JobForm';

export const metadata: Metadata = { title: 'Edit job', robots: { index: false } };

export default function EditJobPage({ params }: PageProps<'/recruiter/jobs/[id]/edit'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditJob params={params} />
    </Suspense>
  );
}

async function EditJob({ params }: { params: PageProps<'/recruiter/jobs/[id]/edit'>['params'] }) {
  const { id } = await params;
  const user = await requireUser('recruiter', `/recruiter/jobs/${id}/edit`);
  const job = await recruiterJob(user.id, id).catch(notFoundOnUserError); // someone else's job → 404
  if (!job) notFound();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Edit job</h1>
      <div className="card mt-6 p-6">
        <JobForm job={job} />
      </div>
    </main>
  );
}
