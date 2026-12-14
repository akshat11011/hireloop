import 'server-only';
import { Types, type QueryFilter } from 'mongoose';
import { z } from 'zod';
import { db } from '../db';
import { Application, Company, Job, JOB_TYPES, User, WORK_MODES, type CompanyDoc, type JobDoc } from '../models';
import { toJob, type JobDTO } from '../dto';
import { objectId, parseInput, UserError } from '../errors';

export const PAGE_SIZE = 10;

// ---------- Search ----------

const list = (v: unknown) => (typeof v === 'string' && v.trim() ? v.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : undefined);

export const searchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  location: z.string().trim().max(60).optional().catch(undefined),
  mode: z.enum(WORK_MODES).optional().catch(undefined),
  type: z.enum(JOB_TYPES).optional().catch(undefined),
  exp: z.coerce.number().int().min(0).max(40).optional().catch(undefined), // my years of experience
  salary: z.coerce.number().int().min(0).max(100_000_000).optional().catch(undefined), // minimum yearly pay (₹)
  skills: z.preprocess(list, z.array(z.string().max(30)).max(10).optional()).catch(undefined),
  posted: z.coerce.number().int().refine((d) => [1, 7, 30].includes(d)).optional().catch(undefined), // days
  page: z.coerce.number().int().min(1).max(500).catch(1).default(1),
});
export type JobSearch = z.infer<typeof searchSchema>;

/** Bad values in the URL are dropped instead of failing the page (people edit URLs by hand). */
export function normalizeSearch(raw: Record<string, string | string[] | undefined>): JobSearch {
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]).filter(([, v]) => v !== undefined && v !== ''));
  return searchSchema.parse(flat);
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function searchFilter(s: JobSearch, now = Date.now()): QueryFilter<JobDoc> {
  const filter: QueryFilter<JobDoc> = { status: 'open' };
  if (s.q) filter.$text = { $search: s.q };
  if (s.location) filter.location = { $regex: escapeRegex(s.location), $options: 'i' };
  if (s.mode) filter.workMode = s.mode;
  if (s.type) filter.type = s.type;
  if (s.exp !== undefined) Object.assign(filter, { experienceMin: { $lte: s.exp }, experienceMax: { $gte: s.exp } });
  if (s.salary) filter.salaryMax = { $gte: s.salary };
  if (s.skills?.length) filter.skills = { $all: s.skills };
  if (s.posted) filter.createdAt = { $gte: new Date(now - s.posted * 86_400_000) };
  return filter;
}

export async function withCompanies(jobs: JobDoc[]): Promise<JobDTO[]> {
  const companies = await Company.find({ _id: { $in: jobs.map((j) => j.company) } }).lean<CompanyDoc[]>();
  const byId = new Map(companies.map((c) => [String(c._id), c]));
  return jobs.map((j) => toJob(j, byId.get(String(j.company))));
}

export async function searchJobs(s: JobSearch) {
  await db();
  const filter = searchFilter(s);
  const sort: Record<string, 1 | -1 | { $meta: 'textScore' }> = s.q ? { score: { $meta: 'textScore' }, createdAt: -1, _id: 1 } : { createdAt: -1, _id: 1 };
  const [jobs, total] = await Promise.all([
    Job.find(filter, s.q ? { score: { $meta: 'textScore' } } : {})
      .sort(sort)
      .skip((s.page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean<JobDoc[]>(),
    Job.countDocuments(filter),
  ]);
  return { items: await withCompanies(jobs), total, page: s.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Most used skills on open jobs, for the filter chips (aggregation). */
export async function popularSkills(limit = 12) {
  await db();
  const rows = await Job.aggregate<{ _id: string; count: number }>([
    { $match: { status: 'open' } },
    { $unwind: '$skills' },
    { $group: { _id: '$skills', count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((r) => ({ skill: r._id, count: r.count }));
}

export async function siteStats() {
  await db();
  const [openJobs, companies] = await Promise.all([Job.countDocuments({ status: 'open' }), Company.countDocuments()]);
  return { openJobs, companies };
}

export async function getJob(jobId: string) {
  if (!Types.ObjectId.isValid(jobId)) return null;
  await db();
  const job = await Job.findById(jobId).lean<JobDoc>();
  if (!job) return null;
  const company = await Company.findById(job.company).lean<CompanyDoc>();
  return toJob(job, company);
}

export async function companyJobs(companyId: string) {
  if (!Types.ObjectId.isValid(companyId)) return null;
  await db();
  const company = await Company.findById(companyId).lean<CompanyDoc>();
  if (!company) return null;
  const jobs = await Job.find({ company: companyId, status: 'open' }).sort({ createdAt: -1 }).lean<JobDoc[]>();
  return { company, jobs: jobs.map((j) => toJob(j, company)) };
}

export async function allOpenJobIds() {
  await db();
  const jobs = await Job.find({ status: 'open' }, { _id: 1, updatedAt: 1 }).sort({ createdAt: -1 }).limit(5000).lean();
  return jobs.map((j) => ({ id: String(j._id), updatedAt: j.updatedAt as Date }));
}

// ---------- Recruiter: post and manage jobs ----------

const skillsInput = z.preprocess(
  (v) => (typeof v === 'string' ? v.split(',') : v),
  z.array(z.string().trim().toLowerCase().max(30)).transform((a) => [...new Set(a.filter(Boolean))]).pipe(z.array(z.string()).min(1, 'Add at least one skill').max(15, 'At most 15 skills')),
);
const optionalMoney = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : v), z.coerce.number().int().min(0).max(100_000_000).nullable());

export const jobSchema = z
  .object({
    title: z.string().trim().min(3, 'At least 3 characters').max(100),
    description: z.string().trim().min(30, 'Describe the role in at least 30 characters').max(8000),
    location: z.string().trim().min(2, 'Where is this job?').max(60),
    workMode: z.enum(WORK_MODES),
    type: z.enum(JOB_TYPES),
    experienceMin: z.coerce.number().int().min(0).max(40),
    experienceMax: z.coerce.number().int().min(0).max(40),
    salaryMin: optionalMoney,
    salaryMax: optionalMoney,
    skills: skillsInput,
  })
  .refine((j) => j.experienceMax >= j.experienceMin, { path: ['experienceMax'], message: 'Must be at least the minimum' })
  .refine((j) => j.salaryMin === null || j.salaryMax === null || j.salaryMax >= j.salaryMin, { path: ['salaryMax'], message: 'Must be at least the minimum' });

async function recruiterWithCompany(recruiterId: string) {
  const user = await User.findById(recruiterId).lean();
  if (!user || user.role !== 'recruiter') throw new UserError('Only recruiters can do this', 'forbidden');
  if (user.readOnly) throw new UserError('The demo recruiter is read-only. Sign up as a recruiter to try this.', 'forbidden');
  if (!user.company) throw new UserError('Create your company profile first', 'invalid');
  return user;
}

/** The job, only if this recruiter owns it (404 otherwise: don't reveal other companies' jobs). */
async function ownJob(recruiterId: string, jobId: string) {
  parseInput(objectId, jobId);
  const job = await Job.findOne({ _id: jobId, recruiter: recruiterId });
  if (!job) throw new UserError('Job not found', 'not_found');
  return job;
}

export async function createJob(recruiterId: string, input: unknown) {
  await db();
  const user = await recruiterWithCompany(recruiterId);
  const data = parseInput(jobSchema, input);
  const job = await Job.create({ ...data, recruiter: recruiterId, company: user.company });
  return String(job._id);
}

export async function updateJob(recruiterId: string, jobId: string, input: unknown) {
  await db();
  await recruiterWithCompany(recruiterId);
  const job = await ownJob(recruiterId, jobId);
  job.set(parseInput(jobSchema, input));
  await job.save();
}

export async function setJobStatus(recruiterId: string, jobId: string, status: 'open' | 'closed') {
  await db();
  await recruiterWithCompany(recruiterId);
  const job = await ownJob(recruiterId, jobId);
  job.status = status;
  await job.save();
}

/** A recruiter's own job for the edit form / pipeline (404 for anyone else's). */
export async function recruiterJob(recruiterId: string, jobId: string) {
  await db();
  const job = await ownJob(recruiterId, jobId);
  const company = await Company.findById(job.company).lean<CompanyDoc>();
  return toJob(job.toObject() as JobDoc, company);
}

/** Recruiter dashboard: jobs with applicant counts per stage (one aggregation). */
export async function recruiterDashboard(recruiterId: string) {
  await db();
  const jobs = await Job.find({ recruiter: recruiterId }).sort({ status: -1, createdAt: -1 }).lean<JobDoc[]>();
  const counts = await Application.aggregate<{ _id: { job: Types.ObjectId; status: string }; n: number }>([
    { $match: { recruiter: new Types.ObjectId(recruiterId) } },
    { $group: { _id: { job: '$job', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const byJob = new Map<string, Record<string, number>>();
  for (const c of counts) {
    const key = String(c._id.job);
    byJob.set(key, { ...(byJob.get(key) ?? {}), [c._id.status]: c.n });
  }
  const totals: Record<string, number> = {};
  for (const c of counts) totals[c._id.status] = (totals[c._id.status] ?? 0) + c.n;
  return {
    jobs: jobs.map((j) => ({ ...toJob(j), stages: byJob.get(String(j._id)) ?? {} })),
    totals,
    openJobs: jobs.filter((j) => j.status === 'open').length,
  };
}
