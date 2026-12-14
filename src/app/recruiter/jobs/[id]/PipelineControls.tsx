'use client';

import { useActionState, useState, useTransition } from 'react';
import { moveStageAction, saveNoteAction } from '@/app/actions';
import { STAGE_TEXT } from '@/lib/format';
import type { Stage } from '@/server/models';
import { FormMessage, SubmitButton } from '@/components/forms';

const VERB: Partial<Record<Stage, string>> = { shortlisted: 'Shortlist', interview: 'Move to interview', offer: 'Make offer', rejected: 'Reject' };

export function StageButtons({ applicationId, next, disabled }: { applicationId: string; next: Stage[]; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  if (next.length === 0) return null;
  return (
    <>
      {next.map((stage) => (
        <button
          key={stage}
          type="button"
          disabled={pending || disabled}
          title={disabled ? 'The demo recruiter is read-only' : undefined}
          className={`btn ${stage === 'rejected' ? 'text-danger' : 'btn-primary'}`}
          onClick={() =>
            startTransition(async () => {
              const res = await moveStageAction(applicationId, stage);
              setError(res?.ok ? '' : (res?.message ?? 'Failed'));
            })
          }
        >
          {VERB[stage] ?? STAGE_TEXT[stage]}
        </button>
      ))}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}

export function NoteForm({ applicationId, note, disabled }: { applicationId: string; note: string; disabled?: boolean }) {
  const [state, action] = useActionState(saveNoteAction.bind(null, applicationId), undefined);
  const [open, setOpen] = useState(Boolean(note));
  if (!open) {
    return (
      <button type="button" className="mt-3 text-sm font-medium text-brand hover:underline" onClick={() => setOpen(true)}>
        + Add private note
      </button>
    );
  }
  return (
    <form action={action} className="mt-4 space-y-2">
      <label htmlFor={`note-${applicationId}`} className="block text-sm font-medium">
        Private note <span className="font-normal text-muted">(only your team sees this)</span>
      </label>
      <textarea id={`note-${applicationId}`} name="note" rows={2} maxLength={2000} defaultValue={note} className="input" disabled={disabled} />
      <div className="flex items-center gap-3">
        {!disabled && (
          <SubmitButton className="btn text-sm" pendingText="Saving…">
            Save note
          </SubmitButton>
        )}
        <FormMessage state={state} />
      </div>
    </form>
  );
}
