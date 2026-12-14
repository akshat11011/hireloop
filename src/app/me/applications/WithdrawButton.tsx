'use client';

import { useState, useTransition } from 'react';
import { withdrawAction } from '@/app/actions';

export function WithdrawButton({ applicationId }: { applicationId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  if (!confirming) {
    return (
      <button type="button" className="btn text-sm" onClick={() => setConfirming(true)}>
        Withdraw
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Confirm withdraw">
      <span>Withdraw this application? This can&apos;t be undone.</span>
      <button
        type="button"
        className="btn border-danger text-danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            try {
              await withdrawAction(applicationId);
            } catch {
              setError('Could not withdraw. It may already be closed.');
            }
          })
        }
      >
        {pending ? 'Withdrawing…' : 'Yes, withdraw'}
      </button>
      <button type="button" className="btn" onClick={() => setConfirming(false)} disabled={pending}>
        Keep it
      </button>
      {error && (
        <p role="alert" className="w-full text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
