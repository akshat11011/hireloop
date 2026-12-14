import { describe, expect, it, beforeEach } from 'vitest';
import { createSession, deleteAllSessions, deleteSession, register, userForToken, verifyLogin } from '@/server/services/accounts';
import { Session, User } from '@/server/models';
import { ValidationError } from '@/server/errors';
import { ensureIndexes, expectCode } from './helpers';

beforeEach(ensureIndexes);

describe('accounts', () => {
  it('registers with a hashed password and rejects a duplicate email (case-insensitive)', async () => {
    await register({ name: 'Asha', email: 'Asha@Example.com', password: 'Password123', role: 'applicant' });
    const stored = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash').lean();
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
    await expectCode(register({ name: 'Asha 2', email: 'ASHA@example.com', password: 'Password123', role: 'applicant' }), 'conflict');
  });

  it('returns field errors for bad input', async () => {
    const err = await register({ name: 'A', email: 'nope', password: 'short', role: 'admin' }).catch((e) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect(Object.keys(err.fields).sort()).toEqual(['email', 'name', 'password', 'role']);
  });

  it('logs in with the right password and gives the same error for wrong password and unknown email', async () => {
    await register({ name: 'Ravi', email: 'ravi@t.dev', password: 'Password123', role: 'recruiter' });
    expect((await verifyLogin({ email: 'ravi@t.dev', password: 'Password123' })).role).toBe('recruiter');
    const wrong = await expectCode(verifyLogin({ email: 'ravi@t.dev', password: 'nope' }), 'unauthorized');
    const unknown = await expectCode(verifyLogin({ email: 'ghost@t.dev', password: 'nope' }), 'unauthorized');
    expect(wrong.message).toBe(unknown.message); // don't reveal which emails exist
  });

  it('locks an email after 8 failed attempts, even with the right password', async () => {
    await register({ name: 'Meera', email: 'meera@t.dev', password: 'Password123', role: 'applicant' });
    for (let i = 0; i < 8; i++) await expectCode(verifyLogin({ email: 'meera@t.dev', password: 'bad' }), 'unauthorized');
    await expectCode(verifyLogin({ email: 'meera@t.dev', password: 'Password123' }), 'rate_limited');
  });

  it('stores only a hash of the session token; expired or deleted sessions stop working', async () => {
    const { id } = await register({ name: 'Kiran', email: 'kiran@t.dev', password: 'Password123', role: 'applicant' });
    const { token } = await createSession(id);
    expect(await Session.exists({ tokenHash: token })).toBeNull(); // raw token is never stored
    expect((await userForToken(token))?.id).toBe(id);
    expect(await userForToken('made-up')).toBeNull();

    await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect(await userForToken(token)).toBeNull();

    const second = await createSession(id);
    await deleteSession(second.token);
    expect(await userForToken(second.token)).toBeNull();
  });

  it('"log out everywhere" removes every session of that user only', async () => {
    const a = (await register({ name: 'Uma', email: 'uma@t.dev', password: 'Password123', role: 'applicant' })).id;
    const b = (await register({ name: 'Dev', email: 'dev@t.dev', password: 'Password123', role: 'applicant' })).id;
    const [a1, a2, b1] = await Promise.all([createSession(a), createSession(a), createSession(b)]);
    await deleteAllSessions(a);
    expect(await userForToken(a1.token)).toBeNull();
    expect(await userForToken(a2.token)).toBeNull();
    expect((await userForToken(b1.token))?.id).toBe(b);
  });
});
