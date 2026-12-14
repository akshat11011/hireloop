import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { companyJobs, getJob, popularSkills, searchJobs, siteStats, type JobSearch } from './services/jobs';
import { toCompany } from './dto';

/**
 * Public data, the same for every visitor, so it is cached ('use cache') and tagged 'jobs'.
 * Every action that changes a job or an application calls updateTag('jobs'), so the next
 * request sees fresh data. Nothing per-user is ever cached here.
 */

export async function cachedSearch(s: JobSearch) {
  'use cache';
  cacheTag('jobs');
  cacheLife('minutes');
  return searchJobs(s);
}

export async function cachedJob(id: string) {
  'use cache';
  cacheTag('jobs', `job:${id}`);
  cacheLife('minutes');
  return getJob(id);
}

export async function cachedSkills() {
  'use cache';
  cacheTag('jobs');
  cacheLife('hours');
  return popularSkills();
}

export async function cachedStats() {
  'use cache';
  cacheTag('jobs');
  cacheLife('hours');
  return siteStats();
}

export async function cachedCompany(id: string) {
  'use cache';
  cacheTag('jobs');
  cacheLife('minutes');
  const result = await companyJobs(id);
  return result ? { company: toCompany(result.company), jobs: result.jobs } : null;
}
