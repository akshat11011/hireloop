import { describe, expect, it, beforeEach } from 'vitest';
import { normalizeSearch, recruiterDashboard, searchJobs, setJobStatus, updateJob, getJob } from '@/server/services/jobs';
import { apply } from '@/server/services/applications';
import { Job, User } from '@/server/models';
import { applicant, ensureIndexes, expectCode, job, jobInput, recruiter } from './helpers';
import { createJob } from '@/server/services/jobs';

beforeEach(ensureIndexes);

describe('search input from the URL', () => {
  it('drops bad values instead of failing the page', () => {
    const s = normalizeSearch({ q: '  react ', mode: 'moon', exp: '-3', salary: 'lots', page: '0', skills: 'React, ,Node.js', posted: '3' });
    expect(s).toEqual({ q: 'react', page: 1, skills: ['react', 'node.js'] });
  });
});

describe('job search', () => {
  it('filters by keyword, skills (all required), experience, salary, work mode and hides closed jobs', async () => {
    const r = await recruiter();
    await job(r, { title: 'React Developer', skills: 'react, typescript', experienceMin: '0', experienceMax: '2', workMode: 'remote', salaryMax: '900000' });
    await job(r, { title: 'Node Backend Engineer', description: 'Design REST APIs with Express and tune MongoDB queries for a payments product.', skills: 'node.js, mongodb', experienceMin: '2', experienceMax: '5', workMode: 'onsite', salaryMax: '1500000' });
    const closed = await job(r, { title: 'React Native Developer', skills: 'react native, react' });
    await setJobStatus(r, closed, 'closed');

    const titles = async (raw: Record<string, string>) => (await searchJobs(normalizeSearch(raw))).items.map((j) => j.title).sort();
    expect(await titles({ q: 'react' })).toEqual(['React Developer']); // the closed React Native job is hidden
    expect(await titles({ q: 'mongodb' })).toEqual(['Node Backend Engineer']); // matches skills too
    expect(await titles({ skills: 'react,typescript' })).toEqual(['React Developer']);
    expect(await titles({ skills: 'react,mongodb' })).toEqual([]);
    expect(await titles({ exp: '3' })).toEqual(['Node Backend Engineer']);
    expect(await titles({ salary: '1000000' })).toEqual(['Node Backend Engineer']);
    expect(await titles({ mode: 'remote' })).toEqual(['React Developer']);
    expect(await titles({ location: '.*' })).toEqual([]); // user text is escaped, not run as a regex
  });

  it('paginates with a stable order', async () => {
    const r = await recruiter();
    for (let i = 0; i < 12; i++) await job(r, { title: `Job ${i}` });
    const p1 = await searchJobs(normalizeSearch({}));
    const p2 = await searchJobs(normalizeSearch({ page: '2' }));
    expect([p1.total, p1.pages, p1.items.length, p2.items.length]).toEqual([12, 2, 10, 2]);
    expect(new Set([...p1.items, ...p2.items].map((j) => j.id)).size).toBe(12);
  });
});

describe('posting jobs', () => {
  it('cleans skills (lowercase, no duplicates) and checks ranges', async () => {
    const r = await recruiter();
    const id = await job(r, { skills: 'React, react , NODE.js,' });
    expect((await getJob(id))?.skills).toEqual(['react', 'node.js']);
    const err = await expectCode(createJob(r, jobInput({ experienceMin: '3', experienceMax: '1', salaryMin: '9', salaryMax: '1' })), 'invalid');
    expect(Object.keys((err as unknown as { fields: object }).fields).sort()).toEqual(['experienceMax', 'salaryMax']);
  });

  it('needs a company, a recruiter account, and a non-demo account', async () => {
    const a = await applicant();
    await expectCode(createJob(a, jobInput()), 'forbidden');
    const r = await recruiter();
    await User.updateOne({ _id: r }, { readOnly: true });
    await expectCode(createJob(r, jobInput()), 'forbidden');
  });

  it("a recruiter can't edit or close another company's job (looks like it doesn't exist)", async () => {
    const owner = await recruiter();
    const other = await recruiter();
    const id = await job(owner);
    await expectCode(updateJob(other, id, jobInput({ title: 'Hacked' })), 'not_found');
    await expectCode(setJobStatus(other, id, 'closed'), 'not_found');
    expect((await Job.findById(id).lean())?.title).toBe('Junior MERN Developer');
  });

  it('dashboard counts applicants per stage for my jobs only', async () => {
    const r = await recruiter();
    const mine = await job(r);
    const theirs = await job(await recruiter());
    await apply(await applicant(), mine, {});
    await apply(await applicant(), mine, {});
    await apply(await applicant(), theirs, {});
    const d = await recruiterDashboard(r);
    expect(d.jobs).toHaveLength(1);
    expect(d.jobs[0].stages).toEqual({ applied: 2 });
    expect(d.totals).toEqual({ applied: 2 });
  });
});
