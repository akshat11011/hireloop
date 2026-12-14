import { z } from 'zod';

/** An error whose message is safe to show to the user. */
export class UserError extends Error {
  constructor(
    message: string,
    public code: 'invalid' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'rate_limited' = 'invalid',
  ) {
    super(message);
  }
}

/** Parse untrusted input; field errors come back keyed by field name for the form to show. */
export function parseInput<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      fields[key] ??= issue.message;
    }
    throw new ValidationError(fields);
  }
  return result.data;
}

export class ValidationError extends UserError {
  constructor(public fields: Record<string, string>) {
    super('Please fix the highlighted fields', 'invalid');
  }
}

/** What every Server Action returns to its form. */
export type FormState = { ok?: boolean; message?: string; fields?: Record<string, string>; values?: Record<string, string> } | undefined;

/** Turn an error into form state; unexpected errors are logged and hidden. */
export function toFormState(err: unknown, values?: Record<string, string>): FormState {
  if (err instanceof ValidationError) return { message: err.message, fields: err.fields, values };
  if (err instanceof UserError) return { message: err.message, values };
  console.error(err);
  return { message: 'Something went wrong. Please try again.', values };
}

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

/** For pages: "not found / not yours" becomes null (then notFound()); real failures still throw. */
export function notFoundOnUserError(err: unknown): null {
  if (err instanceof UserError) return null;
  throw err;
}
