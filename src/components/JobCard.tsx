import Link from 'next/link';
import type { JobDTO } from '@/server/dto';
import { formatExperience, formatSalary, JOB_TYPE_LABEL, timeAgo, WORK_MODE_LABEL } from '@/lib/format';

export function JobCard({ job, now }: { job: JobDTO; now: number }) {
  return (
    <article className="card p-5 transition hover:border-brand/60">
      <div className="flex items-start gap-4">
        <div aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg font-bold text-brand">
          {job.company?.name.charAt(0) ?? '?'}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold">
            <Link href={`/jobs/${job.id}`} className="hover:text-brand">
              {job.title}
            </Link>
          </h3>
          <p className="text-sm text-muted">
            {job.company?.name} · {job.location}
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Job details">
            <li>{formatSalary(job.salaryMin, job.salaryMax)}</li>
            <li>{formatExperience(job.experienceMin, job.experienceMax)}</li>
            <li>{WORK_MODE_LABEL[job.workMode]}</li>
            <li>{JOB_TYPE_LABEL[job.type]}</li>
          </ul>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
            {job.skills.slice(0, 6).map((s) => (
              <li key={s} className="chip">
                {s}
              </li>
            ))}
          </ul>
        </div>
        <p className="shrink-0 text-xs text-muted">{timeAgo(job.createdAt, now)}</p>
      </div>
    </article>
  );
}
