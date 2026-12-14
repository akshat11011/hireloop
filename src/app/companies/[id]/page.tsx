import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { JobCard } from '@/components/JobCard';
import { PageSkeleton } from '@/components/skeletons';
import { cachedCompany } from '@/server/public';
import { requestNow } from '@/server/clock';

export async function generateMetadata({ params }: PageProps<'/companies/[id]'>): Promise<Metadata> {
  const data = await cachedCompany((await params).id);
  if (!data) return { title: 'Company not found' };
  return { title: `Jobs at ${data.company.name}`, description: data.company.about.slice(0, 160), alternates: { canonical: `/companies/${data.company.id}` } };
}

export default function CompanyPage({ params }: PageProps<'/companies/[id]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Company params={params} />
    </Suspense>
  );
}

async function Company({ params }: { params: PageProps<'/companies/[id]'>['params'] }) {
  const data = await cachedCompany((await params).id);
  if (!data) notFound();
  const { company, jobs } = data;
  const now = await requestNow();
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <section className="card p-6">
        <div className="flex items-center gap-4">
          <div aria-hidden className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-2xl font-bold text-brand">
            {company.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{company.name}</h1>
            <p className="text-sm text-muted">
              {[company.location, company.size && `${company.size} people`].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        {company.about && <p className="mt-4 leading-relaxed">{company.about}</p>}
      </section>
      <h2 className="mb-3 mt-8 text-lg font-semibold">
        Open jobs ({jobs.length})
      </h2>
      {jobs.length === 0 ? (
        <p className="card p-6 text-muted">No open jobs right now.</p>
      ) : (
        <div className="space-y-3">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} now={now} />
          ))}
        </div>
      )}
    </main>
  );
}
