'use client';

import { useActionState } from 'react';
import { registerAction } from '@/app/actions';
import { Field, FormMessage, SubmitButton } from '@/components/forms';

export function RegisterForm({ initialRole, next }: { initialRole: 'applicant' | 'recruiter'; next: string }) {
  const [state, action] = useActionState(registerAction, undefined);
  const role = state?.values?.role ?? initialRole;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">I want to</legend>
        <div className="grid grid-cols-2 gap-2" key={role}>
          {[
            ['applicant', 'Find a job'],
            ['recruiter', 'Hire people'],
          ].map(([value, label]) => (
            <label key={value} className="card flex cursor-pointer items-center gap-2 p-3 text-sm font-medium has-checked:border-brand has-checked:bg-brand-soft">
              <input type="radio" name="role" value={value} defaultChecked={role === value} className="accent-brand" />
              {label}
            </label>
          ))}
        </div>
        {state?.fields?.role && <p className="mt-1 text-sm text-danger">{state.fields.role}</p>}
      </fieldset>
      <Field name="name" label="Full name" autoComplete="name" required state={state} />
      <Field name="email" label="Email" type="email" autoComplete="email" required state={state} />
      <Field name="password" label="Password" type="password" autoComplete="new-password" required hint="At least 8 characters" state={state} />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingText="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}
