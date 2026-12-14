import type { JobType, Stage, WorkMode } from '@/server/models';

const lakh = (n: number) => {
  const l = n / 100_000;
  return Number.isInteger(l) ? String(l) : l.toFixed(1);
};

/** ₹4.5–7 LPA (lakhs per annum, how Indian job posts show pay) */
export function formatSalary(min: number | null, max: number | null) {
  if (min === null && max === null) return 'Not disclosed';
  if (min !== null && max !== null) return min === max ? `₹${lakh(min)} LPA` : `₹${lakh(min)}–${lakh(max)} LPA`;
  return min !== null ? `From ₹${lakh(min)} LPA` : `Up to ₹${lakh(max!)} LPA`;
}

export function formatExperience(min: number, max: number) {
  if (max === 0) return 'Fresher';
  if (min === max) return `${min} yr${min === 1 ? '' : 's'}`;
  return `${min}–${max} yrs`;
}

export const WORK_MODE_LABEL: Record<WorkMode, string> = { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' };
export const JOB_TYPE_LABEL: Record<JobType, string> = { 'full-time': 'Full-time', internship: 'Internship', contract: 'Contract', 'part-time': 'Part-time' };
export const STAGE_TEXT: Record<Stage, string> = {
  applied: 'Applied',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Not selected',
  withdrawn: 'Withdrawn',
};

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  const mo = Math.round(d / 30);
  return `${mo} month${mo === 1 ? '' : 's'} ago`;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
