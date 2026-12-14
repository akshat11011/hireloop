import 'server-only';
import { Types } from 'mongoose';
import { z } from 'zod';
import { db } from '../db';
import { Application, Job, Notification, User, type ApplicationDoc, type JobDoc, type Stage, STAGES } from '../models';
import { toApplication, toJob } from '../dto';
import { objectId, parseInput, UserError } from '../errors';
import { withCompanies } from './jobs';

/** Which stage can follow which. The recruiter moves applications forward; the applicant can only withdraw. */
export const NEXT_STAGES: Record<Stage, Stage[]> = {
  applied: ['shortlisted', 'rejected'],
  shortlisted: ['interview', 'rejected'],
  interview: ['offer', 'rejected'],
  offer: [],
  rejected: [],
  withdrawn: [],
};
const WITHDRAWABLE: Stage[] = ['applied', 'shortlisted', 'interview'];

export const STAGE_LABEL: Record<Stage, string> = {
  applied: 'Applied',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Not selected',
  withdrawn: 'Withdrawn',
};

const applySchema = z.object({ coverNote: z.string().trim().max(1500, 'At most 1500 characters').default('') });

export async function apply(applicantId: string, jobId: string, input: unknown) {
  parseInput(objectId, jobId);
  const { coverNote } = parseInput(applySchema, input);
  await db();
  const user = await User.findById(applicantId).lean();
  if (!user || user.role !== 'applicant') throw new UserError('Only applicants can apply', 'forbidden');
  if (!user.resume?.fileId) throw new UserError('Upload your resume in your profile before applying', 'invalid');
  const job = await Job.findById(jobId).lean<JobDoc>();
  if (!job) throw new UserError('Job not found', 'not_found');
  if (job.status !== 'open') throw new UserError('This job is no longer accepting applications', 'conflict');

  try {
    const application = await Application.create({
      job: jobId,
      applicant: applicantId,
      recruiter: job.recruiter,
      coverNote,
      resumeFileId: user.resume.fileId,
      resumeFileName: user.resume.fileName,
      history: [{ status: 'applied', at: new Date() }],
    });
    await Job.updateOne({ _id: jobId }, { $inc: { applicantCount: 1 } });
    return String(application._id);
  } catch (err) {
    // The unique index on (job, applicant) is the real guard against double-applying, even for two clicks at once.
    if ((err as { code?: number }).code === 11000) throw new UserError('You have already applied to this job', 'conflict');
    throw err;
  }
}

export async function withdraw(applicantId: string, applicationId: string) {
  parseInput(objectId, applicationId);
  await db();
  const updated = await Application.findOneAndUpdate(
    { _id: applicationId, applicant: applicantId, status: { $in: WITHDRAWABLE } },
    { $set: { status: 'withdrawn' }, $push: { history: { status: 'withdrawn', at: new Date() } } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new UserError('This application can no longer be withdrawn', 'conflict');
  return String(updated.job);
}

export async function myApplications(applicantId: string) {
  await db();
  const apps = await Application.find({ applicant: applicantId }).sort({ updatedAt: -1 }).lean<ApplicationDoc[]>();
  const jobs = await withCompanies(await Job.find({ _id: { $in: apps.map((a) => a.job) } }).lean<JobDoc[]>());
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return apps.map((a) => ({ ...toApplication(a), job: byId.get(String(a.job)) ?? null }));
}

/** Has this applicant applied to this job? (for the job page's Apply button) */
export async function myApplicationFor(applicantId: string, jobId: string) {
  if (!Types.ObjectId.isValid(jobId)) return null;
  await db();
  const a = await Application.findOne({ applicant: applicantId, job: jobId }).lean<ApplicationDoc>();
  return a ? toApplication(a) : null;
}

/** Applicants for one of MY jobs. Anyone else's job → not found. */
export async function pipeline(recruiterId: string, jobId: string) {
  parseInput(objectId, jobId);
  await db();
  const job = await Job.findOne({ _id: jobId, recruiter: recruiterId }).lean<JobDoc>();
  if (!job) throw new UserError('Job not found', 'not_found');
  const apps = await Application.find({ job: jobId }).sort({ createdAt: -1 }).lean<ApplicationDoc[]>();
  const people = await User.find({ _id: { $in: apps.map((a) => a.applicant) } }).lean();
  const byId = new Map(people.map((p) => [String(p._id), p]));
  return {
    job: toJob(job),
    applications: apps.map((a) => {
      const p = byId.get(String(a.applicant));
      return {
        ...toApplication(a),
        recruiterNote: a.recruiterNote ?? '',
        applicant: p
          ? { name: p.name, email: p.email, headline: p.headline ?? '', location: p.location ?? '', experienceYears: p.experienceYears ?? 0, skills: (p.skills ?? []) as string[] }
          : null,
      };
    }),
  };
}

/** Move an application along. The check and the update are ONE atomic query, so two recruiters can't race. */
export async function moveStage(recruiterId: string, applicationId: string, next: Stage) {
  parseInput(objectId, applicationId);
  parseInput(z.enum(STAGES), next);
  await db();
  const recruiter = await User.findById(recruiterId).lean();
  if (recruiter?.readOnly) throw new UserError('The demo recruiter is read-only. Sign up as a recruiter to try this.', 'forbidden');
  const allowedFrom = (Object.keys(NEXT_STAGES) as Stage[]).filter((s) => NEXT_STAGES[s].includes(next));
  const app = await Application.findOneAndUpdate(
    { _id: applicationId, recruiter: recruiterId, status: { $in: allowedFrom } },
    { $set: { status: next }, $push: { history: { status: next, at: new Date() } } },
    { returnDocument: 'after' },
  );
  if (!app) {
    const exists = await Application.exists({ _id: applicationId, recruiter: recruiterId });
    throw new UserError(exists ? `Can't move this application to "${STAGE_LABEL[next]}"` : 'Application not found', exists ? 'conflict' : 'not_found');
  }
  const job = await Job.findById(app.job, { title: 1 }).lean();
  await Notification.create({
    user: app.applicant,
    text: `Your application for "${job?.title ?? 'a job'}" moved to: ${STAGE_LABEL[next]}`,
    link: '/me/applications',
  });
  return { jobId: String(app.job), applicantId: String(app.applicant) };
}

export async function saveRecruiterNote(recruiterId: string, applicationId: string, note: unknown) {
  parseInput(objectId, applicationId);
  const text = parseInput(z.string().trim().max(2000), note);
  await db();
  const recruiter = await User.findById(recruiterId).lean();
  if (recruiter?.readOnly) throw new UserError('The demo recruiter is read-only.', 'forbidden');
  const res = await Application.updateOne({ _id: applicationId, recruiter: recruiterId }, { recruiterNote: text });
  if (res.matchedCount === 0) throw new UserError('Application not found', 'not_found');
}
