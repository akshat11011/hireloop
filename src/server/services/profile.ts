import 'server-only';
import { Readable } from 'stream';
import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import { db } from '../db';
import { Application, Company, Notification, User, type CompanyDoc } from '../models';
import { toCompany } from '../dto';
import { parseInput, UserError } from '../errors';

export const MAX_RESUME_BYTES = 2 * 1024 * 1024;

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: 'resumes' });
}

// ---------- Applicant profile ----------

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(60),
  headline: z.string().trim().max(120).default(''),
  location: z.string().trim().max(60).default(''),
  experienceYears: z.coerce.number().int().min(0, 'Can’t be negative').max(40),
  skills: z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',') : v),
    z.array(z.string().trim().toLowerCase().max(30)).transform((a) => [...new Set(a.filter(Boolean))].slice(0, 20)),
  ),
});

export async function getProfile(userId: string) {
  await db();
  const u = await User.findById(userId).lean();
  if (!u) throw new UserError('Not found', 'not_found');
  return {
    name: u.name,
    email: u.email,
    headline: u.headline ?? '',
    location: u.location ?? '',
    experienceYears: u.experienceYears ?? 0,
    skills: u.skills ?? [],
    resume: u.resume?.fileId ? { fileName: u.resume.fileName ?? 'resume.pdf', size: u.resume.size ?? 0, uploadedAt: u.resume.uploadedAt?.toISOString() ?? '' } : null,
  };
}

export async function updateProfile(userId: string, input: unknown) {
  const data = parseInput(profileSchema, input);
  await db();
  await User.updateOne({ _id: userId, role: 'applicant' }, data);
}

/**
 * Save a resume PDF in MongoDB (GridFS: files split into chunks). The type is checked from the
 * file's first bytes ("%PDF-"), not its name. The previous file is kept if an application still uses it.
 */
export async function saveResume(userId: string, file: File) {
  if (!(file instanceof File) || file.size === 0) throw new UserError('Choose a PDF file');
  if (file.size > MAX_RESUME_BYTES) throw new UserError('Resume must be 2 MB or smaller');
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') throw new UserError('Only PDF files are accepted');
  const fileName = (file.name || 'resume.pdf').replace(/[^\w.\- ]+/g, '_').slice(0, 80);

  await db();
  const user = await User.findById(userId);
  if (!user || user.role !== 'applicant') throw new UserError('Only applicants have a resume', 'forbidden');

  const fileId = new Types.ObjectId();
  await new Promise<void>((resolve, reject) => {
    Readable.from(bytes)
      .pipe(bucket().openUploadStreamWithId(fileId, fileName, { metadata: { owner: user._id, contentType: 'application/pdf' } }))
      .on('finish', () => resolve())
      .on('error', reject);
  });

  const previous = user.resume?.fileId;
  user.set('resume', { fileId, fileName, size: bytes.length, uploadedAt: new Date() });
  await user.save();
  if (previous && !(await Application.exists({ resumeFileId: previous }))) {
    await bucket().delete(previous).catch(() => {});
  }
}

/**
 * Who may open a resume: its owner, or a recruiter who received an application with that file.
 * Returns the file's info, or null (the route then answers 404, so it never reveals that a file exists).
 */
export async function resumeAccess(viewerId: string, fileId: string) {
  if (!Types.ObjectId.isValid(fileId)) return null;
  await db();
  const id = new Types.ObjectId(fileId);
  const [file] = await bucket().find({ _id: id }).toArray();
  if (!file) return null;
  const isOwner = String(file.metadata?.owner) === viewerId;
  const isRecruiter = !isOwner && (await Application.exists({ resumeFileId: id, recruiter: viewerId }));
  if (!isOwner && !isRecruiter) return null;
  return { id, fileName: file.filename, length: file.length };
}

export function openResume(id: Types.ObjectId) {
  return bucket().openDownloadStream(id);
}

/** The file id behind an application's resume, if this viewer may see it. */
export async function applicationResumeId(viewerId: string, applicationId: string) {
  if (!Types.ObjectId.isValid(applicationId)) return null;
  await db();
  const app = await Application.findOne({ _id: applicationId, $or: [{ recruiter: viewerId }, { applicant: viewerId }] }, { resumeFileId: 1 }).lean();
  return app?.resumeFileId ? String(app.resumeFileId) : null;
}

export async function myResumeId(userId: string) {
  await db();
  const u = await User.findById(userId, { resume: 1 }).lean();
  return u?.resume?.fileId ? String(u.resume.fileId) : null;
}

// ---------- Saved jobs ----------

export async function toggleSaved(userId: string, jobId: string) {
  if (!Types.ObjectId.isValid(jobId)) throw new UserError('Job not found', 'not_found');
  await db();
  const user = await User.findById(userId, { savedJobs: 1, role: 1 });
  if (!user || user.role !== 'applicant') throw new UserError('Only applicants can save jobs', 'forbidden');
  const saved = (user.savedJobs as Types.ObjectId[]).some((j) => String(j) === jobId);
  await User.updateOne({ _id: userId }, saved ? { $pull: { savedJobs: jobId } } : { $addToSet: { savedJobs: jobId } });
  return !saved;
}

export async function savedJobIds(userId: string): Promise<string[]> {
  await db();
  const u = await User.findById(userId, { savedJobs: 1 }).lean();
  return ((u?.savedJobs ?? []) as Types.ObjectId[]).map(String);
}

// ---------- Company (recruiter) ----------

export const companySchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(80),
  website: z.union([z.literal(''), z.url('Enter a full URL, like https://example.com').max(200)]).default(''),
  location: z.string().trim().max(60).default(''),
  size: z.string().trim().max(30).default(''),
  about: z.string().trim().max(3000).default(''),
});

export async function getMyCompany(recruiterId: string) {
  await db();
  const c = await Company.findOne({ owner: recruiterId }).lean<CompanyDoc>();
  return c ? toCompany(c) : null;
}

export async function saveCompany(recruiterId: string, input: unknown) {
  const data = parseInput(companySchema, input);
  await db();
  const user = await User.findById(recruiterId).lean();
  if (!user || user.role !== 'recruiter') throw new UserError('Only recruiters have a company', 'forbidden');
  if (user.readOnly) throw new UserError('The demo recruiter is read-only. Sign up as a recruiter to try this.', 'forbidden');
  const company = await Company.findOneAndUpdate({ owner: recruiterId }, { $set: data }, { upsert: true, returnDocument: 'after' });
  await User.updateOne({ _id: recruiterId }, { company: company._id });
  return String(company._id);
}

// ---------- Notifications ----------

export async function notifications(userId: string) {
  await db();
  const rows = await Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(30).lean();
  return rows.map((n) => ({ id: String(n._id), text: n.text, link: n.link ?? '', read: n.read, createdAt: (n.createdAt as Date).toISOString() }));
}

export async function unreadCount(userId: string) {
  await db();
  return Notification.countDocuments({ user: userId, read: false });
}

export async function markAllRead(userId: string) {
  await db();
  await Notification.updateMany({ user: userId, read: false }, { read: true });
}
