import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSession, deleteSession, SESSION_DAYS, userForToken } from './services/accounts';
import type { Role } from './models';

export const SESSION_COOKIE = 'hl_session';

export type SessionUser = NonNullable<Awaited<ReturnType<typeof userForToken>>>;

/** Login cookie: httpOnly (JavaScript can't read it), SameSite=Lax, Secure in production. */
export async function startSession(userId: string) {
  const { token, expiresAt } = await createSession(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function endSession() {
  const jar = await cookies();
  await deleteSession(jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
}

/**
 * The signed-in user, or null. `cache` = one database lookup per request, however many
 * components ask. This is the Data Access Layer: every page and action goes through here.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return userForToken(token);
});

/** For pages and actions that need a login (and optionally a role). */
export async function requireUser(role?: Role, next?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  if (role && user.role !== role) redirect(user.role === 'recruiter' ? '/recruiter' : '/jobs');
  return user;
}
