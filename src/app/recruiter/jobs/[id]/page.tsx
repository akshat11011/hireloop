import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { NEXT_STAGES, pipeline } from '@/server/services/applications';
import { notFoundOnUserError } from '@/server/errors';
import { PageSkeleton } from '@/components/skeletons';
import { formatDate, STAGE_TEXT } from '@/lib/format';
import { STAGES, type Stage } from '@/server/models';
import { NoteForm, StageButtons } from './PipelineControls';

export const metadata: Metadata = { title: 'Applicants', robots: { index: false } };

export default function PipelinePage({ params, searchParams }: PageProps<'/recruiter/jobs/[id]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Pipeline params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const TABS: (Stage | 'all')[] = ['all', 'applied', 'shortlisted', 'interview', 'offer', 'rejected', 'withdrawn'];

async function Pipeline({ params, searchParams }: Pick<PageProps<'/recruiter/jobs/[id]'>, 'params' | 'searchParams'>) {
  const { id } = await params;
  const user = await requireUser('recruiter', `/recruiter/jobs/${id}`);
  const data = await pipeline(user.id, id).catch(notFoundOnUserError);
  if (!data) notFound();
  const sp = await searchParams;
  const tab = (STAGES as readonly string[]).includes(String(sp.stage)) ? (sp.stage as Stage) : 'all';
  const { job, applications } = data;
  const count = (s: Stage | 'all') => (s === 'all' ? applications.length : applications.filter((a) => a.status === s).length);
  const shown = tab === 'all' ? applications : applications.filter((a) => a.status === tab);
  const jobSkills = new Set(job.skills);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/recruiter" className="hover:text-brand">
          Dashboard
        </Link>{' '}
        / Applicants
      </nav>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{job.title}</h1>
          <p className="text-sm text-muted">
            {job.location} · {job.status === 'open' ? 'Open' : 'Closed'} · posted {formatDate(job.createdAt)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/jobs/${job.id}`} className="btn">
            View public page
          </Link>
          {!user.readOnly && (
            <Link href={`/recruiter/jobs/${job.id}/edit`} className="btn">
              Edit job
            </Link>
          )}
        </div>
      </div>

      <nav aria-label="Filter by stage" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t}
            href={t === 'all' ? `/recruiter/jobs/${job.id}` : `/recruiter/jobs/${job.id}?stage=${t}`}
            aria-current={tab === t ? 'page' : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${tab === t ? 'border-brand bg-brand text-brand-fg' : 'border-line hover:border-muted'}`}
          >
            {t === 'all' ? 'All' : STAGE_TEXT[t]} <span className="tabular-nums opacity-75">{count(t)}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="card mt-6 p-8 text-center text-muted">No applicants {tab === 'all' ? 'yet' : 'at this stage'}.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {shown.map((a) => (
            <li key={a.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{a.applicant?.name ?? 'Deleted user'}</h2>
                  <p className="text-sm text-muted">
                    {[a.applicant?.headline, a.applicant?.location, a.applicant && `${a.applicant.experienceYears} yrs exp`].filter(Boolean).join(' · ')}
                  </p>
                  <p className="text-sm text-muted">
                    {a.applicant?.email} · applied {formatDate(a.createdAt)}
                  </p>
                </div>
                <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold">{STAGE_TEXT[a.status]}</span>
              </div>
              {a.applicant && a.applicant.skills.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
                  {a.applicant.skills.map((s) => (
                    <li key={s} className={`chip ${jobSkills.has(s) ? 'bg-brand text-brand-fg' : ''}`}>
                      {s}
                      {jobSkills.has(s) && <span className="sr-only"> (matches the job)</span>}
                    </li>
                  ))}
                </ul>
              )}
              {a.coverNote && <blockquote className="mt-3 border-l-2 border-line pl-3 text-sm italic text-muted">{a.coverNote}</blockquote>}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {a.hasResume && (
                  <a href={`/api/resumes/app-${a.id}`} target="_blank" rel="noopener" className="btn">
                    Open resume (PDF)
                  </a>
                )}
                <StageButtons applicationId={a.id} next={NEXT_STAGES[a.status]} disabled={user.readOnly} />
              </div>
              <NoteForm applicationId={a.id} note={a.recruiterNote} disabled={user.readOnly} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
