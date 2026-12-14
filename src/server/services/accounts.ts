import 'server-only';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { z } from 'zod';
import { db } from '../db';
import { LoginAttempt, ROLES, Session, User } from '../models';
import { parseInput, UserError } from '../errors';

export const SESSION_DAYS = 7;
const MAX_ATTEMPTS = 8; // per email per 15 minutes

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(60),
  email,
  password: z.string().min(8, 'At least 8 characters').max(72),
  role: z.enum(ROLES, 'Choose applicant or recruiter'),
});
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password').max(72) });

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const DUMMY_HASH = bcrypt.hashSync(randomBytes(12).toString('hex'), 10);

export async function register(input: unknown) {
  const data = parseInput(registerSchema, input);
  await db();
  if (await User.exists({ email: data.email })) throw new UserError('An account with this email already exists', 'conflict');
  const user = await User.create({ name: data.name, email: data.email, role: data.role, passwordHash: await bcrypt.hash(data.password, 10) });
  return { id: String(user._id), role: user.role };
}

/**
 * Check email + password. Failed attempts are stored in MongoDB (auto-deleted after 15 min), so the
 * limit holds even when every request lands on a different serverless instance.
 */
export async function verifyLogin(input: unknown) {
  const data = parseInput(loginSchema, input);
  await db();
  const key = `login:${data.email}`;
  if ((await LoginAttempt.countDocuments({ key })) >= MAX_ATTEMPTS) {
    throw new UserError('Too many attempts. Please wait 15 minutes and try again.', 'rate_limited');
  }
  const user = await User.findOne({ email: data.email }).select('+passwordHash');
  const ok = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH); // same timing either way
  if (!user || !ok) {
    await LoginAttempt.create({ key });
    throw new UserError('Wrong email or password', 'unauthorized');
  }
  await LoginAttempt.deleteMany({ key });
  return { id: String(user._id), role: user.role };
}

/** New session: a random token goes in the cookie; only its hash is stored. */
export async function createSession(userId: string) {
  await db();
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await Session.create({ user: userId, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt };
}

export async function userForToken(token: string | undefined) {
  if (!token) return null;
  await db();
  // Expiry is checked with the database's clock ($$NOW). The TTL index also deletes old sessions,
  // but it runs only once a minute, so the check is still needed.
  const session = await Session.findOne({ tokenHash: hashToken(token), $expr: { $gt: ['$expiresAt', '$$NOW'] } }).lean();
  if (!session) return null;
  const user = await User.findById(session.user).lean();
  if (!user) return null;
  return { id: String(user._id), name: user.name, email: user.email, role: user.role as (typeof ROLES)[number], readOnly: Boolean(user.readOnly), companyId: user.company ? String(user.company) : null };
}

export async function deleteSession(token: string | undefined) {
  if (!token) return;
  await db();
  await Session.deleteOne({ tokenHash: hashToken(token) });
}

/** "Log out everywhere": delete every session of this user. */
export async function deleteAllSessions(userId: string) {
  await db();
  await Session.deleteMany({ user: userId });
}
