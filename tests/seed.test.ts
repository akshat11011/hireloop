import { describe, expect, it, beforeEach } from 'vitest';
import { seedDatabase, DEMO_APPLICANT, DEMO_PASSWORD, DEMO_RECRUITER } from '@/server/seed';
import { verifyLogin } from '@/server/services/accounts';
import { myApplications, pipeline } from '@/server/services/applications';
import { recruiterDashboard } from '@/server/services/jobs';
import { Application, Job, User } from '@/server/models';
import { ensureIndexes } from './helpers';

beforeEach(ensureIndexes);

describe('demo data', () => {
  it('seeds once, with working demo logins and a read-only recruiter', async () => {
    await seedDatabase({ quiet: true });
    await seedDatabase({ quiet: true }); // second run is skipped
    expect(await Job.countDocuments()).toBe(16);
    expect(await Application.countDocuments()).toBe(16);

    const app = await verifyLogin({ email: DEMO_APPLICANT, password: DEMO_PASSWORD });
    const rec = await verifyLogin({ email: DEMO_RECRUITER, password: DEMO_PASSWORD });
    expect((await User.findById(rec.id).lean())?.readOnly).toBe(true);

    const mine = await myApplications(app.id);
    expect(mine.map((a) => a.status).sort()).toEqual(['applied', 'interview', 'rejected', 'shortlisted']);
    expect(mine.every((a) => new Date(a.createdAt) <= new Date())).toBe(true);

    const dash = await recruiterDashboard(rec.id);
    expect(dash.totals.applied).toBeGreaterThan(0);
    const first = dash.jobs.find((j) => j.applicantCount > 0)!;
    expect((await pipeline(rec.id, first.id)).applications.length).toBe(first.applicantCount);
  });
});
