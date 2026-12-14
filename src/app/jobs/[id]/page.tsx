import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/skeletons';
import { formatDate, formatExperience, formatSalary, JOB_TYPE_LABEL, WORK_MODE_LABEL } from '@/lib/format';
import { cachedJob } from '@/server/public';
import type { JobDTO } from '@/server/dto';
import { ApplyPanel } from './ApplyPanel';

export async function generateMetadata({ params }: PageProps<'/jobs/[id]'>): Promise<Metadata> {
  const job = await cachedJob((await params).id);
  if (!job) return { title: 'Job not found' };
  const description = `${job.company?.name} is hiring a ${job.title} in ${job.location} (${WORK_MODE_LABEL[job.workMode]}). ${formatSalary(job.salaryMin, job.salaryMax)}. Skills: ${job.skills.join(', ')}.`;
  return {
    title: `${job.title} at ${job.company?.name}`,
    description,
    alternates: { canonical: `/jobs/${job.id}` },
    openGraph: { title: `${job.title} at ${job.company?.name}`, description, type: 'article' },
    robots: job.status === 'closed' ? { index: false } : undefined,
  };
}

export default function JobPage({ params }: PageProps<'/jobs/[id]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <JobDetails params={params} />
    </Suspense>
  );
}

/** Google for Jobs reads this structured data (JobPosting) to show the job in search results. */
function jobPostingJsonLd(job: JobDTO) {
  const typeMap = { 'full-time': 'FULL_TIME', 'part-time': 'PART_TIME', contract: 'CONTRACTOR', internship: 'INTERN' } as const;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: job.description.replace(/\n/g, '<br>'),
    datePosted: job.createdAt,
    validThrough: new Date(new Date(job.createdAt).getTime() + 60 * 86_400_000).toISOString(),
    employmentType: typeMap[job.type],
    hiringOrganization: { '@type': 'Organization', name: job.company?.name, sameAs: job.company?.website || undefined },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.location, addressCountry: 'IN' } },
    ...(job.workMode === 'remote' ? { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: 'India' } } : {}),
    ...(job.salaryMin !== null || job.salaryMax !== null
      ? { baseSalary: { '@type': 'MonetaryAmount', currency: 'INR', value: { '@type': 'QuantitativeValue', minValue: job.salaryMin ?? undefined, maxValue: job.salaryMax ?? undefined, unitText: 'YEAR' } } }
      : {}),
    skills: job.skills.join(', '),
  };
  // Escape "<" so text from the database can never close the <script> tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

async function JobDetails({ params }: { params: PageProps<'/jobs/[id]'>['params'] }) {
  const { id } = await params;
  const job = await cachedJob(id);
  if (!job) notFound();
  const closed = job.status === 'closed';

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_320px]">
      {!closed && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jobPostingJsonLd(job) }} />}
      <article className="card p-6 sm:p-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
          <Link href="/jobs" className="hover:text-brand">
            Jobs
          </Link>{' '}
          / {job.title}
        </nav>
        <div className="flex items-start gap-4">
          <div aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-2xl font-bold text-brand">
            {job.company?.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
            <p className="mt-1 text-muted">
              {job.company && (
                <Link href={`/companies/${job.company.id}`} className="font-medium text-fg hover:text-brand">
                  {job.company.name}
                </Link>
              )}{' '}
              · {job.location}
            </p>
          </div>
        </div>
        {closed && (
          <p role="status" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            This job is closed and no longer accepting applications.
          </p>
        )}
        <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-line p-4 text-sm sm:grid-cols-4">
          {[
            ['Salary', formatSalary(job.salaryMin, job.salaryMax)],
            ['Experience', formatExperience(job.experienceMin, job.experienceMax)],
            ['Work mode', WORK_MODE_LABEL[job.workMode]],
            ['Type', JOB_TYPE_LABEL[job.type]],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-8 font-semibold">Skills</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {job.skills.map((s) => (
            <li key={s}>
              <Link href={`/jobs?skills=${encodeURIComponent(s)}`} className="chip hover:bg-brand hover:text-brand-fg">
                {s}
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="mt-8 font-semibold">About the role</h2>
        <div className="mt-2 whitespace-pre-line leading-relaxed text-fg/90">{job.description}</div>
        <p className="mt-8 text-sm text-muted">
          Posted {formatDate(job.createdAt)} · {job.applicantCount} applicant{job.applicantCount === 1 ? '' : 's'}
        </p>
      </article>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Suspense fallback={<div className="card h-48 animate-pulse bg-line/30" />}>
          <ApplyPanel job={job} />
        </Suspense>
        {job.company && (
          <section className="card p-5">
            <h2 className="font-semibold">About {job.company.name}</h2>
            <p className="mt-2 text-sm text-muted">{job.company.about}</p>
            <Link href={`/companies/${job.company.id}`} className="mt-3 inline-block text-sm font-medium text-brand hover:underline">
              More jobs at {job.company.name} →
            </Link>
          </section>
        )}
      </aside>
    </main>
  );
}
