import { describe, expect, it, beforeEach } from 'vitest';
import { apply, moveStage, myApplications, pipeline, saveRecruiterNote, withdraw } from '@/server/services/applications';
import { setJobStatus } from '@/server/services/jobs';
import { Application, Job, Notification, User } from '@/server/models';
import { applicant, ensureIndexes, expectCode, job, recruiter } from './helpers';

beforeEach(ensureIndexes);

async function setup() {
  const r = await recruiter();
  const jobId = await job(r);
  const a = await applicant();
  return { r, jobId, a };
}

describe('applying', () => {
  it('needs a resume, an open job and an applicant account', async () => {
    const { r, jobId } = await setup();
    await expectCode(apply(await applicant({ resume: false }), jobId, {}), 'invalid');
    await expectCode(apply(r, jobId, {}), 'forbidden');
    await setJobStatus(r, jobId, 'closed');
    await expectCode(apply(await applicant(), jobId, {}), 'conflict');
  });

  it('allows one application per job, even with two clicks at the same time', async () => {
    const { jobId, a } = await setup();
    const results = await Promise.allSettled([apply(a, jobId, {}), apply(a, jobId, {})]);
    expect(results.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await Application.countDocuments({ job: jobId })).toBe(1);
    expect((await Job.findById(jobId).lean())?.applicantCount).toBe(1);
  });

  it('keeps the resume that was sent, even if the applicant uploads a new one later', async () => {
    const { jobId, a } = await setup();
    await apply(a, jobId, { coverNote: 'Hi' });
    const sent = (await Application.findOne({ job: jobId }).lean())!.resumeFileId;
    const { saveResume } = await import('@/server/services/profile');
    const { pdf } = await import('./helpers');
    await saveResume(a, pdf('v2'));
    const current = (await User.findById(a).lean())!.resume!.fileId;
    expect(String(current)).not.toBe(String(sent));
    expect((await Application.findOne({ job: jobId }).lean())!.resumeFileId?.toString()).toBe(String(sent));
  });
});

describe('pipeline', () => {
  it('moves forward step by step and notifies the applicant', async () => {
    const { r, jobId, a } = await setup();
    const appId = await apply(a, jobId, {});
    await expectCode(moveStage(r, appId, 'offer'), 'conflict'); // can't skip straight to offer
    await moveStage(r, appId, 'shortlisted');
    await moveStage(r, appId, 'interview');
    await moveStage(r, appId, 'offer');
    await expectCode(moveStage(r, appId, 'rejected'), 'conflict'); // offer is final
    const [mine] = await myApplications(a);
    expect(mine.history.map((h) => h.status)).toEqual(['applied', 'shortlisted', 'interview', 'offer']);
    expect(await Notification.countDocuments({ user: a })).toBe(3);
  });

  it("another recruiter can't see, move or annotate my applicants", async () => {
    const { jobId, a } = await setup();
    const appId = await apply(a, jobId, {});
    const other = await recruiter();
    await expectCode(pipeline(other, jobId), 'not_found');
    await expectCode(moveStage(other, appId, 'shortlisted'), 'not_found');
    await expectCode(saveRecruiterNote(other, appId, 'x'), 'not_found');
    expect((await Application.findById(appId).lean())?.status).toBe('applied');
  });

  it('the read-only demo recruiter cannot change anything', async () => {
    const { r, jobId, a } = await setup();
    const appId = await apply(a, jobId, {});
    await User.updateOne({ _id: r }, { readOnly: true });
    await expectCode(moveStage(r, appId, 'shortlisted'), 'forbidden');
    expect((await pipeline(r, jobId)).applications).toHaveLength(1); // but can look
  });

  it('applicant can withdraw while in progress, but not after a decision or twice', async () => {
    const { r, jobId, a } = await setup();
    const appId = await apply(a, jobId, {});
    await expectCode(withdraw(await applicant(), appId), 'conflict'); // not theirs
    await withdraw(a, appId);
    await expectCode(withdraw(a, appId), 'conflict');
    await expectCode(moveStage(r, appId, 'shortlisted'), 'conflict'); // recruiter can't move a withdrawn one

    const job2 = await job(r, { title: 'Second job' });
    const app2 = await apply(a, job2, {});
    await moveStage(r, app2, 'rejected');
    await expectCode(withdraw(a, app2), 'conflict');
  });

  it("private recruiter notes never appear in the applicant's view", async () => {
    const { r, jobId, a } = await setup();
    const appId = await apply(a, jobId, {});
    await saveRecruiterNote(r, appId, 'Weak on SQL');
    expect(JSON.stringify(await myApplications(a))).not.toContain('Weak on SQL');
    expect((await pipeline(r, jobId)).applications[0].recruiterNote).toBe('Weak on SQL');
  });
});
