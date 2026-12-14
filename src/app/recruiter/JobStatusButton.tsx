'use client';

import { useState, useTransition } from 'react';
import { setJobStatusAction } from '@/app/actions';

export function JobStatusButton({ jobId, status, disabled }: { jobId: string; status: 'open' | 'closed'; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const next = status === 'open' ? 'closed' : 'open';
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${status === 'open' ? 'bg-ok/15 text-ok' : 'bg-line text-muted'}`}>{status === 'open' ? 'Open' : 'Closed'}</span>
      <button
        type="button"
        className="text-xs font-medium text-brand hover:underline disabled:text-muted disabled:no-underline"
        disabled={pending || disabled}
        title={disabled ? 'The demo recruiter is read-only' : undefined}
        onClick={() =>
          startTransition(async () => {
            const res = await setJobStatusAction(jobId, next);
            setError(res?.ok ? '' : (res?.message ?? 'Failed'));
          })
        }
      >
        {pending ? '…' : status === 'open' ? 'Close' : 'Reopen'}
      </button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
