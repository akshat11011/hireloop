import { Application, Company, Job, LoginAttempt, Session, User } from '@/server/models';
import { register } from '@/server/services/accounts';
import { saveCompany, saveResume } from '@/server/services/profile';
import { createJob } from '@/server/services/jobs';

/** Make sure unique indexes exist before tests that rely on them. */
export async function ensureIndexes() {
  await Promise.all([User.init(), Application.init(), Job.init(), Session.init(), Company.init(), LoginAttempt.init()]);
}

let n = 0;
export const pdf = (text = 'resume') => new File([`%PDF-1.4\n${text}\n%%EOF`], 'cv.pdf', { type: 'application/pdf' });

export async function applicant(opts: { resume?: boolean } = {}) {
  n += 1;
  const { id } = await register({ name: `Applicant ${n}`, email: `a${n}@t.dev`, password: 'Password123', role: 'applicant' });
  if (opts.resume !== false) await saveResume(id, pdf(`a${n}`));
  return id;
}

export async function recruiter() {
  n += 1;
  const { id } = await register({ name: `Recruiter ${n}`, email: `r${n}@t.dev`, password: 'Password123', role: 'recruiter' });
  await saveCompany(id, { name: `Company ${n}`, location: 'Pune' });
  return id;
}

export const jobInput = (over: Record<string, unknown> = {}) => ({
  title: 'Junior MERN Developer',
  description: 'Build features with React and Node.js. Write tests and review code with the team.',
  location: 'Pune',
  workMode: 'hybrid',
  type: 'full-time',
  experienceMin: '0',
  experienceMax: '2',
  salaryMin: '400000',
  salaryMax: '700000',
  skills: 'React, Node.js, MongoDB',
  ...over,
});

export async function job(recruiterId: string, over: Record<string, unknown> = {}) {
  return createJob(recruiterId, jobInput(over));
}

/** Expect a rejected promise with a UserError of this code. */
export async function expectCode(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; message: string };
    if (err.code !== code) throw new Error(`Expected "${code}" but got "${err.code}": ${err.message}`);
    return err;
  }
  throw new Error(`Expected "${code}" but the call succeeded`);
}
