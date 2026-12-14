import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { myApplications } from '@/server/services/applications';
import { ListSkeleton } from '@/components/skeletons';
import { formatDate, STAGE_TEXT } from '@/lib/format';
import type { Stage } from '@/server/models';
import { WithdrawButton } from './WithdrawButton';

export const metadata: Metadata = { title: 'My applications', robots: { index: false } };

export default function ApplicationsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">My applications</h1>
      <Suspense fallback={<ListSkeleton count={3} />}>
        <Applications />
      </Suspense>
    </main>
  );
}

const PATH: Stage[] = ['applied', 'shortlisted', 'interview', 'offer'];
const tone: Record<Stage, string> = {
  applied: 'bg-brand-soft text-fg',
  shortlisted: 'bg-brand-soft text-fg',
  interview: 'bg-brand text-brand-fg',
  offer: 'bg-ok text-white',
  rejected: 'bg-danger/15 text-danger',
  withdrawn: 'bg-line text-muted',
};

async function Applications() {
  const user = await requireUser('applicant', '/me/applications');
  const apps = await myApplications(user.id);
  if (apps.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="font-medium">You haven&apos;t applied to any jobs yet.</p>
        <Link href="/jobs" className="btn btn-primary mt-4">
          Find jobs
        </Link>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {apps.map((a) => {
        const reached = new Map(a.history.map((h) => [h.status, h.at]));
        const ended = a.status === 'rejected' || a.status === 'withdrawn';
        return (
          <li key={a.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{a.job ? <Link href={`/jobs/${a.job.id}`} className="hover:text-brand">{a.job.title}</Link> : 'Job removed'}</h2>
                <p className="text-sm text-muted">
                  {a.job?.company?.name} · applied {formatDate(a.createdAt)}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone[a.status]}`}>{STAGE_TEXT[a.status]}</span>
            </div>
            {/* Timeline: each step shows the date it was reached */}
            <ol className="mt-4 grid grid-cols-4 gap-1 text-xs" aria-label="Progress">
              {PATH.map((stage) => {
                const at = reached.get(stage);
                return (
                  <li key={stage} className="space-y-1">
                    <div className={`h-1.5 rounded-full ${at ? (ended ? 'bg-muted' : 'bg-brand') : 'bg-line'}`} />
                    <p className={at ? 'font-medium' : 'text-muted'}>
                      {STAGE_TEXT[stage]}
                      <span className="sr-only">{at ? ' (reached)' : ' (not reached)'}</span>
                    </p>
                    {at && <p className="text-muted">{formatDate(at)}</p>}
                  </li>
                );
              })}
            </ol>
            {ended && (
              <p className="mt-3 text-sm text-muted">
                {a.status === 'withdrawn' ? 'You withdrew this application' : 'The company decided not to move forward'} on {formatDate(reached.get(a.status) ?? a.updatedAt)}.
              </p>
            )}
            {['applied', 'shortlisted', 'interview'].includes(a.status) && (
              <div className="mt-4">
                <WithdrawButton applicationId={a.id} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
