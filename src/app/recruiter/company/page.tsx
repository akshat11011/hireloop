import type { Metadata } from 'next';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { getMyCompany } from '@/server/services/profile';
import { PageSkeleton } from '@/components/skeletons';
import { CompanyForm } from './CompanyForm';

export const metadata: Metadata = { title: 'Company profile', robots: { index: false } };

export default function CompanyPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Company />
    </Suspense>
  );
}

async function Company() {
  const user = await requireUser('recruiter', '/recruiter/company');
  const company = await getMyCompany(user.id);
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold">{company ? 'Company profile' : 'Create your company profile'}</h1>
      <p className="mt-1 text-sm text-muted">Applicants see this on every job you post.</p>
      <div className="card mt-6 p-6">
        <CompanyForm company={company} readOnly={user.readOnly} />
      </div>
    </main>
  );
}
