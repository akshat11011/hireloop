'use client';

import { useActionState, useId, useRef, useState } from 'react';
import { updateProfileAction, uploadResumeAction } from '@/app/actions';
import { Field, FormMessage, SubmitButton } from '@/components/forms';

const MAX_BYTES = 2 * 1024 * 1024;

export function ResumeForm({ hasResume }: { hasResume: boolean }) {
  const [state, action] = useActionState(uploadResumeAction, undefined);
  const [clientError, setClientError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const fileId = useId();
  return (
    <form
      action={action}
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        // Quick check in the browser for a fast message. The server checks again: this one can be bypassed.
        const file = input.current?.files?.[0];
        const problem = !file ? 'Choose a PDF file' : file.size > MAX_BYTES ? 'Resume must be 2 MB or smaller' : '';
        setClientError(problem);
        if (problem) e.preventDefault();
      }}
    >
      <label htmlFor={fileId} className="block text-sm font-medium">
        {hasResume ? 'Replace with a new PDF' : 'Upload a PDF'} <span className="font-normal text-muted">(max 2 MB)</span>
      </label>
      <input ref={input} id={fileId} name="resume" type="file" accept="application/pdf,.pdf" className="block w-full text-sm file:btn file:mr-3" />
      {clientError ? (
        <p role="alert" className="text-sm text-danger">
          {clientError}
        </p>
      ) : (
        <FormMessage state={state} />
      )}
      <SubmitButton pendingText="Uploading…">Upload</SubmitButton>
    </form>
  );
}

type Profile = { name: string; headline: string; location: string; experienceYears: number; skills: string[] };

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(updateProfileAction, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field name="name" label="Full name" defaultValue={profile.name} state={state} />
      <Field name="headline" label="Headline" defaultValue={profile.headline} placeholder="e.g. MERN developer" state={state} />
      <Field name="location" label="City" defaultValue={profile.location} state={state} />
      <Field name="experienceYears" label="Years of experience" type="number" min={0} max={40} defaultValue={profile.experienceYears} state={state} />
      <div className="sm:col-span-2">
        <Field name="skills" label="Skills" defaultValue={profile.skills.join(', ')} hint="Comma separated, e.g. react, node.js, mongodb" state={state} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton>Save profile</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
