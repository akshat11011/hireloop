'use client';

import { useActionState, useId } from 'react';
import { saveJobAction } from '@/app/actions';
import { Field, FormMessage, SubmitButton } from '@/components/forms';
import { JOB_TYPE_LABEL, WORK_MODE_LABEL } from '@/lib/format';
import type { JobDTO } from '@/server/dto';

const MODES = Object.entries(WORK_MODE_LABEL);
const TYPES = Object.entries(JOB_TYPE_LABEL);

export function JobForm({ job }: { job?: JobDTO }) {
  const [state, action] = useActionState(saveJobAction.bind(null, job?.id ?? null), undefined);
  const uid = useId();
  const v = (name: string, fallback: string | number | null | undefined) => state?.values?.[name] ?? (fallback === null || fallback === undefined ? '' : String(fallback));

  return (
    <form action={action} className="space-y-5" noValidate>
      <Field name="title" label="Job title" defaultValue={v('title', job?.title)} placeholder="e.g. Junior MERN Developer" state={state} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field name="location" label="City" defaultValue={v('location', job?.location)} state={state} />
        <div className="space-y-1">
          <label htmlFor={`${uid}workMode`} className="block text-sm font-medium">
            Work mode
          </label>
          <select id={`${uid}workMode`} name="workMode" defaultValue={v('workMode', job?.workMode ?? 'hybrid')} className="input" key={v('workMode', job?.workMode)}>
            {MODES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}type`} className="block text-sm font-medium">
            Job type
          </label>
          <select id={`${uid}type`} name="type" defaultValue={v('type', job?.type ?? 'full-time')} className="input" key={v('type', job?.type)}>
            {TYPES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Experience (years)</legend>
        <Field name="experienceMin" label="Minimum" type="number" min={0} max={40} defaultValue={v('experienceMin', job?.experienceMin ?? 0)} state={state} />
        <Field name="experienceMax" label="Maximum" type="number" min={0} max={40} defaultValue={v('experienceMax', job?.experienceMax ?? 2)} state={state} />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Yearly salary in ₹ (optional)</legend>
        <Field name="salaryMin" label="From" type="number" min={0} step={10000} defaultValue={v('salaryMin', job?.salaryMin)} placeholder="e.g. 450000" state={state} />
        <Field name="salaryMax" label="To" type="number" min={0} step={10000} defaultValue={v('salaryMax', job?.salaryMax)} placeholder="e.g. 700000" state={state} />
      </fieldset>
      <Field name="skills" label="Skills" defaultValue={v('skills', job?.skills.join(', '))} hint="Comma separated, e.g. react, node.js, mongodb" state={state} />
      <Field name="description" label="Description" textarea rows={12} defaultValue={v('description', job?.description)} state={state} />
      <FormMessage state={state} />
      <SubmitButton pendingText={job ? 'Saving…' : 'Publishing…'}>{job ? 'Save changes' : 'Publish job'}</SubmitButton>
    </form>
  );
}
