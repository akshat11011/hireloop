import { Schema, model, models, Types, type InferSchemaType, type Model } from 'mongoose';

export const ROLES = ['applicant', 'recruiter'] as const;
export const WORK_MODES = ['onsite', 'hybrid', 'remote'] as const;
export const JOB_TYPES = ['full-time', 'internship', 'contract', 'part-time'] as const;
export const STAGES = ['applied', 'shortlisted', 'interview', 'offer', 'rejected', 'withdrawn'] as const;
export type Role = (typeof ROLES)[number];
export type WorkMode = (typeof WORK_MODES)[number];
export type JobType = (typeof JOB_TYPES)[number];
export type Stage = (typeof STAGES)[number];

/** Next.js reloads modules in development; reuse a model if it was already compiled. */
function getModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (models[name] as Model<T>) ?? model<T>(name, schema);
}

// ---------- Users (both roles) ----------
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    readOnly: { type: Boolean, default: false }, // the public demo recruiter can look, not change
    // Applicant profile
    headline: { type: String, default: '' },
    location: { type: String, default: '' },
    experienceYears: { type: Number, default: 0 },
    skills: { type: [String], default: [] },
    resume: {
      fileId: { type: Types.ObjectId, default: null }, // GridFS file
      fileName: String,
      size: Number,
      uploadedAt: Date,
    },
    savedJobs: { type: [{ type: Types.ObjectId, ref: 'Job' }], default: [] },
    // Recruiter
    company: { type: Types.ObjectId, ref: 'Company', default: null },
  },
  { timestamps: true },
);
export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const User = getModel('User', userSchema);

// ---------- Sessions (stored in the database, so they can be revoked) ----------
const sessionSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true }, // SHA-256 of the cookie value
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // MongoDB deletes expired sessions
export const Session = getModel('Session', sessionSchema);

// ---------- Login attempts (rate limiting that works across serverless instances) ----------
const attemptSchema = new Schema({
  key: { type: String, required: true, index: true },
  at: { type: Date, default: Date.now, expires: 15 * 60 }, // auto-deleted after 15 minutes
});
export const LoginAttempt = getModel('LoginAttempt', attemptSchema);

// ---------- Companies ----------
const companySchema = new Schema(
  {
    owner: { type: Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    website: { type: String, default: '' },
    location: { type: String, default: '' },
    about: { type: String, default: '' },
    size: { type: String, default: '' },
  },
  { timestamps: true },
);
export type CompanyDoc = InferSchemaType<typeof companySchema> & { _id: Types.ObjectId };
export const Company = getModel('Company', companySchema);

// ---------- Jobs ----------
const jobSchema = new Schema(
  {
    company: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    recruiter: { type: Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    location: { type: String, required: true, trim: true },
    workMode: { type: String, enum: WORK_MODES, required: true },
    type: { type: String, enum: JOB_TYPES, required: true },
    experienceMin: { type: Number, required: true, min: 0 },
    experienceMax: { type: Number, required: true, min: 0 },
    salaryMin: { type: Number, default: null }, // rupees per year
    salaryMax: { type: Number, default: null },
    skills: { type: [String], default: [] }, // stored lowercase for matching
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    applicantCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);
jobSchema.index({ title: 'text', skills: 'text', description: 'text' }, { weights: { title: 10, skills: 6, description: 1 } });
jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ status: 1, skills: 1 });
export type JobDoc = InferSchemaType<typeof jobSchema> & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };
export const Job = getModel('Job', jobSchema);

// ---------- Applications ----------
const applicationSchema = new Schema(
  {
    job: { type: Types.ObjectId, ref: 'Job', required: true },
    applicant: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    recruiter: { type: Types.ObjectId, ref: 'User', required: true, index: true }, // the job's owner, for fast permission checks
    status: { type: String, enum: STAGES, default: 'applied' },
    history: [{ _id: false, status: String, at: Date }],
    coverNote: { type: String, default: '' },
    resumeFileId: { type: Types.ObjectId, default: null }, // the resume as it was when they applied
    resumeFileName: String,
    recruiterNote: { type: String, default: '' }, // private to the recruiter
  },
  { timestamps: true },
);
applicationSchema.index({ job: 1, applicant: 1 }, { unique: true }); // one application per job
applicationSchema.index({ job: 1, status: 1, createdAt: -1 });
export type ApplicationDoc = InferSchemaType<typeof applicationSchema> & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };
export const Application = getModel('Application', applicationSchema);

// ---------- In-app notifications ----------
const notificationSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
notificationSchema.index({ user: 1, createdAt: -1 });
export const Notification = getModel('Notification', notificationSchema);
