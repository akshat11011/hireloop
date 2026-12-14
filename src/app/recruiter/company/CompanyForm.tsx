'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { saveCompanyAction } from '@/app/actions';
import { Field, FormMessage, SubmitButton } from '@/components/forms';
import type { CompanyDTO } from '@/server/dto';

export function CompanyForm({ company, readOnly }: { company: CompanyDTO | null; readOnly: boolean }) {
  const [state, action] = useActionState(saveCompanyAction, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field name="name" label="Company name" defaultValue={company?.name} state={state} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="location" label="Headquarters" defaultValue={company?.location} placeholder="e.g. Pune" state={state} />
        <Field name="size" label="Team size" defaultValue={company?.size} placeholder="e.g. 50–200" state={state} />
      </div>
      <Field name="website" label="Website" type="url" defaultValue={company?.website} placeholder="https://" state={state} />
      <Field name="about" label="About the company" textarea defaultValue={company?.about} state={state} />
      <FormMessage state={state} />
      <div className="flex items-center gap-3">
        <SubmitButton>Save company</SubmitButton>
        {(company || state?.ok) && (
          <Link href="/recruiter/jobs/new" className="btn">
            Post a job →
          </Link>
        )}
      </div>
      {readOnly && <p className="text-sm text-muted">The demo recruiter is read-only: saving is turned off.</p>}
    </form>
  );
}
