import type { Types } from 'mongoose';
import type { ApplicationDoc, CompanyDoc, JobDoc, JobType, Stage, WorkMode } from './models';

/**
 * Plain objects that are safe to send to the browser (Client Components) and to cache.
 * Database documents never leave the server: only the fields listed here do.
 */
const id = (v: Types.ObjectId | string | null | undefined) => (v ? String(v) : null);

export interface CompanyDTO {
  id: string;
  name: string;
  website: string;
  location: string;
  about: string;
  size: string;
}
export const toCompany = (c: CompanyDoc): CompanyDTO => ({
  id: String(c._id),
  name: c.name,
  website: c.website ?? '',
  location: c.location ?? '',
  about: c.about ?? '',
  size: c.size ?? '',
});

export interface JobDTO {
  id: string;
  title: string;
  description: string;
  location: string;
  workMode: WorkMode;
  type: JobType;
  experienceMin: number;
  experienceMax: number;
  salaryMin: number | null;
  salaryMax: number | null;
  skills: string[];
  status: 'open' | 'closed';
  applicantCount: number;
  createdAt: string;
  company: CompanyDTO | null;
  recruiterId: string;
}
export const toJob = (j: JobDoc, company?: CompanyDoc | null): JobDTO => ({
  id: String(j._id),
  title: j.title,
  description: j.description,
  location: j.location,
  workMode: j.workMode as WorkMode,
  type: j.type as JobType,
  experienceMin: j.experienceMin,
  experienceMax: j.experienceMax,
  salaryMin: j.salaryMin ?? null,
  salaryMax: j.salaryMax ?? null,
  skills: j.skills ?? [],
  status: j.status as 'open' | 'closed',
  applicantCount: j.applicantCount ?? 0,
  createdAt: new Date(j.createdAt).toISOString(),
  company: company ? toCompany(company) : null,
  recruiterId: String(j.recruiter),
});

export interface ApplicationDTO {
  id: string;
  jobId: string;
  status: Stage;
  history: { status: Stage; at: string }[];
  coverNote: string;
  hasResume: boolean;
  resumeFileName: string | null;
  createdAt: string;
  updatedAt: string;
}
export const toApplication = (a: ApplicationDoc): ApplicationDTO => ({
  id: String(a._id),
  jobId: String(a.job),
  status: a.status as Stage,
  history: (a.history ?? []).map((h) => ({ status: h.status as Stage, at: new Date(h.at!).toISOString() })),
  coverNote: a.coverNote ?? '',
  hasResume: Boolean(a.resumeFileId),
  resumeFileName: a.resumeFileName ?? null,
  createdAt: new Date(a.createdAt).toISOString(),
  updatedAt: new Date(a.updatedAt).toISOString(),
});

export { id as idOf };
