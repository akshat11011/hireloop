'use server';

import { redirect } from 'next/navigation';
import { refresh, updateTag } from 'next/cache';
import { endSession, getCurrentUser, requireUser, startSession } from '@/server/session';
import { deleteAllSessions, register, verifyLogin } from '@/server/services/accounts';
import { createJob, setJobStatus, updateJob } from '@/server/services/jobs';
import { apply, moveStage, saveRecruiterNote, withdraw } from '@/server/services/applications';
import { markAllRead, saveCompany, saveResume, toggleSaved, updateProfile } from '@/server/services/profile';
import { toFormState, type FormState } from '@/server/errors';
import { safeNext } from '@/lib/safeNext';
import { DEMO_APPLICANT, DEMO_PASSWORD, DEMO_RECRUITER } from '@/server/seed';
import type { Stage } from '@/server/models';

/**
 * Server Actions: the browser calls these like functions, Next.js turns each call into a POST.
 * Rule: every action checks who is calling (getCurrentUser / requireUser) itself. Hiding a
 * button in the UI is not security. The business rules live in src/server/services.
 */

const fields = (form: FormData, ...names: string[]) => Object.fromEntries(names.map((n) => [n, String(form.get(n) ?? '')]));

// ---------- Accounts ----------

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const values = fields(form, 'email');
  let role: string;
  try {
    const user = await verifyLogin(fields(form, 'email', 'password'));
    await startSession(user.id);
    role = user.role;
  } catch (err) {
    return toFormState(err, values);
  }
  redirect(safeNext(form.get('next'), role === 'recruiter' ? '/recruiter' : '/jobs'));
}

export async function demoLoginAction(form: FormData) {
  const who = form.get('who') === 'recruiter' ? DEMO_RECRUITER : DEMO_APPLICANT;
  const user = await verifyLogin({ email: who, password: DEMO_PASSWORD });
  await startSession(user.id);
  redirect(safeNext(form.get('next'), user.role === 'recruiter' ? '/recruiter' : '/jobs'));
}

export async function registerAction(_prev: FormState, form: FormData): Promise<FormState> {
  const values = fields(form, 'name', 'email', 'role');
  let role: string;
  try {
    const user = await register(fields(form, 'name', 'email', 'password', 'role'));
    await startSession(user.id);
    role = user.role;
  } catch (err) {
    return toFormState(err, values);
  }
  const next = safeNext(form.get('next'), '');
  redirect(role === 'recruiter' ? '/recruiter/company' : next ? `/me/profile?next=${encodeURIComponent(next)}` : '/me/profile');
}

export async function logoutAction() {
  await endSession();
  redirect('/');
}

export async function logoutEverywhereAction() {
  const user = await requireUser();
  await deleteAllSessions(user.id);
  await endSession();
  redirect('/login');
}

// ---------- Applicant ----------

export async function updateProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser('applicant');
  const values = fields(form, 'name', 'headline', 'location', 'experienceYears', 'skills');
  try {
    await updateProfile(user.id, values);
    refresh();
    return { ok: true, message: 'Profile saved' };
  } catch (err) {
    return toFormState(err, values);
  }
}

export async function uploadResumeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser('applicant');
  try {
    await saveResume(user.id, form.get('resume') as File);
    refresh();
    return { ok: true, message: 'Resume uploaded' };
  } catch (err) {
    return toFormState(err);
  }
}

export async function applyAction(jobId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/jobs/${jobId}`)}`);
  const values = fields(form, 'coverNote');
  try {
    await apply(user.id, jobId, values);
  } catch (err) {
    return toFormState(err, values);
  }
  updateTag(`job:${jobId}`);
  updateTag('jobs');
  return { ok: true, message: 'Application sent' };
}

export async function withdrawAction(applicationId: string) {
  const user = await requireUser('applicant');
  const jobId = await withdraw(user.id, applicationId);
  updateTag(`job:${jobId}`); // also re-renders the current page
}

export async function toggleSavedAction(jobId: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/jobs/${jobId}`)}`);
  const saved = await toggleSaved(user.id, jobId);
  refresh();
  return saved;
}

export async function markNotificationsReadAction() {
  const user = await requireUser();
  await markAllRead(user.id);
  refresh();
}

// ---------- Recruiter ----------

const JOB_FIELDS = ['title', 'description', 'location', 'workMode', 'type', 'experienceMin', 'experienceMax', 'salaryMin', 'salaryMax', 'skills'];

export async function saveCompanyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser('recruiter');
  const values = fields(form, 'name', 'website', 'location', 'size', 'about');
  try {
    await saveCompany(user.id, values);
  } catch (err) {
    return toFormState(err, values);
  }
  updateTag('jobs');
  return { ok: true, message: 'Company saved' };
}

export async function saveJobAction(jobId: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser('recruiter');
  const values = fields(form, ...JOB_FIELDS);
  let id = jobId;
  try {
    if (jobId) await updateJob(user.id, jobId, values);
    else id = await createJob(user.id, values);
  } catch (err) {
    return toFormState(err, values);
  }
  updateTag('jobs');
  updateTag(`job:${id}`);
  redirect(`/recruiter/jobs/${id}`);
}

export async function setJobStatusAction(jobId: string, status: 'open' | 'closed'): Promise<FormState> {
  const user = await requireUser('recruiter');
  try {
    await setJobStatus(user.id, jobId, status);
  } catch (err) {
    return toFormState(err);
  }
  updateTag('jobs');
  updateTag(`job:${jobId}`);
  return { ok: true };
}

export async function moveStageAction(applicationId: string, next: Stage): Promise<FormState> {
  const user = await requireUser('recruiter');
  try {
    await moveStage(user.id, applicationId, next);
    refresh();
    return { ok: true };
  } catch (err) {
    return toFormState(err);
  }
}

export async function saveNoteAction(applicationId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser('recruiter');
  try {
    await saveRecruiterNote(user.id, applicationId, String(form.get('note') ?? ''));
    refresh();
    return { ok: true, message: 'Note saved' };
  } catch (err) {
    return toFormState(err);
  }
}

