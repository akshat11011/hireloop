import { describe, expect, it, beforeEach } from 'vitest';
import { applicationResumeId, getProfile, myResumeId, resumeAccess, saveResume, toggleSaved, savedJobIds } from '@/server/services/profile';
import { apply } from '@/server/services/applications';
import { applicant, ensureIndexes, expectCode, job, pdf, recruiter } from './helpers';
import { safeNext } from '@/lib/safeNext';
import { formatExperience, formatSalary, timeAgo } from '@/lib/format';

beforeEach(ensureIndexes);

describe('resume upload', () => {
  it('accepts a real PDF and rejects other files by their content, not their name', async () => {
    const a = await applicant({ resume: false });
    await expectCode(saveResume(a, new File(['<script>alert(1)</script>'], 'cv.pdf')), 'invalid');
    await expectCode(saveResume(a, new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.pdf')), 'invalid');
    await saveResume(a, new File(['%PDF-1.7 ok'], '../../etc/my "cv".pdf'));
    const p = await getProfile(a);
    expect(p.resume?.fileName).toBe('.._.._etc_my _cv_.pdf'); // unsafe characters removed
  });
});

describe('who can open a resume', () => {
  it('the owner, and a recruiter the person applied to; nobody else', async () => {
    const r = await recruiter();
    const a = await applicant();
    const jobId = await job(r);
    const appId = await apply(a, jobId, {});
    const fileId = (await myResumeId(a))!;

    expect(await resumeAccess(a, fileId)).not.toBeNull(); // owner
    expect(await applicationResumeId(r, appId)).toBe(fileId); // the job's recruiter
    expect(await resumeAccess(r, fileId)).not.toBeNull();

    const stranger = await recruiter();
    expect(await applicationResumeId(stranger, appId)).toBeNull();
    expect(await resumeAccess(stranger, fileId)).toBeNull();
    expect(await resumeAccess(await applicant(), fileId)).toBeNull();
    expect(await resumeAccess(a, 'not-an-id')).toBeNull();
  });
});

describe('saved jobs', () => {
  it('toggles on and off', async () => {
    const a = await applicant();
    const jobId = await job(await recruiter());
    expect(await toggleSaved(a, jobId)).toBe(true);
    expect(await savedJobIds(a)).toEqual([jobId]);
    expect(await toggleSaved(a, jobId)).toBe(false);
    expect(await savedJobIds(a)).toEqual([]);
  });
});

describe('small helpers', () => {
  it('safeNext only allows same-site paths', () => {
    expect(safeNext('/jobs/1', '/')).toBe('/jobs/1');
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'jobs', undefined, 42]) expect(safeNext(bad, '/home')).toBe('/home');
  });

  it('formats salary and experience the way Indian job posts do', () => {
    expect(formatSalary(450000, 700000)).toBe('₹4.5–7 LPA');
    expect(formatSalary(null, null)).toBe('Not disclosed');
    expect(formatSalary(null, 1200000)).toBe('Up to ₹12 LPA');
    expect(formatExperience(0, 0)).toBe('Fresher');
    expect(formatExperience(1, 3)).toBe('1–3 yrs');
    expect(timeAgo('2026-01-01T00:00:00Z', Date.parse('2026-01-03T00:00:00Z'))).toBe('2 days ago');
  });

  it('pdf helper used by tests starts with the PDF signature', async () => {
    expect(new TextDecoder().decode((await pdf().arrayBuffer()).slice(0, 5))).toBe('%PDF-');
  });
});
