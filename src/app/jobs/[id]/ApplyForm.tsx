'use client';

import { useActionState, useId, useOptimistic, useTransition } from 'react';
import { applyAction, toggleSavedAction } from '@/app/actions';
import { FormMessage, SubmitButton } from '@/components/forms';

export function ApplyForm({ jobId, resumeName }: { jobId: string; resumeName: string }) {
  // The job id travels with the call. The server never trusts it blindly: it re-loads the job,
  // checks it is open and that this user hasn't applied yet.
  const [state, action] = useActionState(applyAction.bind(null, jobId), undefined);
  const noteId = useId();
  if (state?.ok) {
    return (
      <p role="status" className="rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok">
        Application sent! You&apos;ll get a notification when the recruiter updates it.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-muted">
        Resume: <span className="font-medium text-fg">{resumeName}</span>
      </p>
      <div className="space-y-1">
        <label htmlFor={noteId} className="text-sm font-medium">
          Note to the recruiter <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id={noteId} name="coverNote" rows={4} maxLength={1500} defaultValue={state?.values?.coverNote} className="input" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingText="Sending…">
        Apply now
      </SubmitButton>
    </form>
  );
}

/** Save/unsave: the star flips immediately (optimistic), then the server confirms. */
export function SaveButton({ jobId, initiallySaved }: { jobId: string; initiallySaved: boolean }) {
  const [saved, setSaved] = useOptimistic(initiallySaved);
  const [, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn w-full"
      aria-pressed={saved}
      onClick={() =>
        startTransition(async () => {
          setSaved(!saved);
          await toggleSavedAction(jobId);
        })
      }
    >
      {saved ? '★ Saved' : '☆ Save for later'}
    </button>
  );
}
