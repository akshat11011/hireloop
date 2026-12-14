'use client';

import { useId } from 'react';
import { useFormStatus } from 'react-dom';
import type { FormState } from '@/server/errors';
import type { ReactNode } from 'react';

/** Submit button that disables itself while its form's Server Action runs. */
export function SubmitButton({ children, pendingText, className = 'btn btn-primary' }: { children: ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending}>
      {pending ? (pendingText ?? 'Saving…') : children}
    </button>
  );
}

/** Label + input + error message, wired together for screen readers. */
export function Field({
  name,
  label,
  state,
  hint,
  defaultValue,
  textarea,
  ...rest
}: {
  name: string;
  label: string;
  state?: FormState;
  hint?: string;
  defaultValue?: string | number;
  textarea?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  // Unique per instance: Next.js keeps recently visited pages mounted (hidden), so plain ids like
  // "name" would exist twice and <label htmlFor> could point at the hidden page's input.
  const id = `${useId()}${name}`;
  const error = state?.fields?.[name];
  const value = state?.values?.[name] ?? defaultValue;
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  const common = { id, name, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy, className: 'input' };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {textarea ? (
        // key resets the field when the server sends back different values
        <textarea key={String(value ?? '')} defaultValue={value} rows={6} {...common} {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} />
        ) : (
          <input key={String(value ?? '')} defaultValue={value} {...common} {...(rest as React.InputHTMLAttributes<HTMLInputElement>)} />
        )}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return (
    <p role={state.ok ? 'status' : 'alert'} className={`rounded-lg px-3 py-2 text-sm ${state.ok ? 'bg-ok/10 text-ok' : 'bg-danger/10 text-danger'}`}>
      {state.message}
    </p>
  );
}
