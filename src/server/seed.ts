import bcrypt from 'bcryptjs';
import mongoose, { Types } from 'mongoose';
import { Readable } from 'stream';
import { Application, Company, Job, Notification, Session, User, LoginAttempt, type Stage } from './models';

/** Public demo logins (shown on the login page). */
export const DEMO_PASSWORD = 'HireLoopDemo1';
export const DEMO_APPLICANT = 'applicant@hireloop.dev';
export const DEMO_RECRUITER = 'recruiter@hireloop.dev';

const COMPANIES = [
  { name: 'Northwind Fintech', location: 'Bengaluru', size: '200–500', website: 'https://example.com/northwind', about: 'Payments and lending products used by small businesses across India.' },
  { name: 'Lumen Health', location: 'Hyderabad', size: '50–200', website: 'https://example.com/lumen', about: 'Telemedicine and clinic software for tier-2 cities.' },
  { name: 'Brightcart', location: 'Mumbai', size: '500+', website: 'https://example.com/brightcart', about: 'Online grocery and quick-commerce in 30 cities.' },
  { name: 'Orbit Labs', location: 'Pune', size: '10–50', website: 'https://example.com/orbit', about: 'A small product studio building SaaS tools for creators.' },
  { name: 'Kestrel Logistics', location: 'Gurugram', size: '200–500', website: 'https://example.com/kestrel', about: 'Route planning and fleet tracking for delivery companies.' },
];

type SeedJob = [title: string, skills: string[], type: string, mode: string, expMin: number, expMax: number, salaryMin: number | null, salaryMax: number | null];
const JOBS: SeedJob[] = [
  ['Junior MERN Stack Developer', ['react', 'node.js', 'express', 'mongodb'], 'full-time', 'hybrid', 0, 2, 450_000, 700_000],
  ['React Native Developer', ['react native', 'typescript', 'redux'], 'full-time', 'onsite', 1, 3, 600_000, 1_000_000],
  ['Frontend Developer (React)', ['react', 'typescript', 'tailwind css'], 'full-time', 'remote', 0, 2, 400_000, 650_000],
  ['Backend Developer (Node.js)', ['node.js', 'express', 'mongodb', 'redis'], 'full-time', 'hybrid', 1, 4, 700_000, 1_200_000],
  ['Full Stack Intern', ['javascript', 'react', 'node.js'], 'internship', 'onsite', 0, 0, 180_000, 240_000],
  ['Next.js Developer', ['next.js', 'react', 'typescript'], 'full-time', 'remote', 1, 3, 800_000, 1_300_000],
  ['QA Automation Engineer', ['playwright', 'javascript', 'ci/cd'], 'full-time', 'hybrid', 1, 3, 500_000, 800_000],
  ['DevOps Engineer', ['docker', 'aws', 'ci/cd', 'linux'], 'full-time', 'onsite', 2, 5, 900_000, 1_600_000],
  ['UI Developer', ['html', 'css', 'javascript', 'figma'], 'contract', 'remote', 0, 2, 300_000, 500_000],
  ['Senior Node.js Engineer', ['node.js', 'typescript', 'postgresql', 'microservices'], 'full-time', 'hybrid', 4, 8, 2_000_000, 3_200_000],
  ['Data Analyst', ['sql', 'python', 'excel', 'power bi'], 'full-time', 'onsite', 0, 2, 400_000, 600_000],
  ['Mobile App Intern (React Native)', ['react native', 'javascript'], 'internship', 'remote', 0, 0, 150_000, 200_000],
  ['Java Backend Developer', ['java', 'spring boot', 'mysql'], 'full-time', 'onsite', 1, 4, 600_000, 1_100_000],
  ['Product Engineer (MERN)', ['react', 'node.js', 'mongodb', 'aws'], 'full-time', 'hybrid', 2, 5, 1_200_000, 1_800_000],
  ['Technical Support Engineer', ['linux', 'sql', 'networking'], 'full-time', 'onsite', 0, 1, 300_000, 450_000],
  ['Part-time React Tutor', ['react', 'javascript'], 'part-time', 'remote', 1, 10, null, null],
];

function description(title: string, company: string, skills: string[]) {
  return `${company} is hiring a ${title} to join a small, friendly product team.

What you'll do
- Build and ship features end to end with ${skills.slice(0, 2).join(' and ')}
- Write clean, tested code and take part in code reviews
- Work closely with design and product to improve the experience for our users

What we're looking for
- Hands-on experience with ${skills.join(', ')}
- Good problem-solving skills and clear communication
- Curiosity and willingness to learn

Why join us
- Health insurance, learning budget and flexible hours
- Mentorship from experienced engineers`;
}

const tinyPdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 144]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 52>>stream\nBT /F1 18 Tf 40 70 Td (Sample resume: Demo Applicant) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

async function storePdf(owner: Types.ObjectId, name: string) {
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: 'resumes' });
  const id = new Types.ObjectId();
  await new Promise<void>((resolve, reject) => {
    Readable.from(tinyPdf).pipe(bucket.openUploadStreamWithId(id, name, { metadata: { owner, contentType: 'application/pdf' } })).on('finish', () => resolve()).on('error', reject);
  });
  return id;
}

/** Demo data: 5 companies, 16 jobs, applicants and applications at every stage. Only seeds an empty database unless reset. */
export async function seedDatabase({ reset = false, quiet = false } = {}) {
  const log = (m: string) => !quiet && console.log(m);
  if (!reset && (await Job.estimatedDocumentCount()) > 0) {
    log('[seed] database already has jobs: skipped');
    return;
  }
  if (reset) {
    await Promise.all([User.deleteMany({}), Company.deleteMany({}), Job.deleteMany({}), Application.deleteMany({}), Notification.deleteMany({}), Session.deleteMany({}), LoginAttempt.deleteMany({})]);
    await mongoose.connection.db!.collection('resumes.files').deleteMany({});
    await mongoose.connection.db!.collection('resumes.chunks').deleteMany({});
  }
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = Date.now();

  const recruiters = await User.insertMany(
    COMPANIES.map((c, i) => ({
      name: i === 0 ? 'Demo Recruiter (read-only)' : `${c.name.split(' ')[0]} Hiring`,
      email: i === 0 ? DEMO_RECRUITER : `hiring@${c.name.split(' ')[0].toLowerCase()}.example.com`,
      passwordHash: hash,
      role: 'recruiter',
      readOnly: i === 0,
    })),
  );
  const companies = await Company.insertMany(COMPANIES.map((c, i) => ({ ...c, owner: recruiters[i]._id })));
  await Promise.all(recruiters.map((r, i) => User.updateOne({ _id: r._id }, { company: companies[i]._id })));

  const jobs = await Job.insertMany(
    JOBS.map(([title, skills, type, mode, expMin, expMax, sMin, sMax], i) => {
      const c = i % companies.length;
      return {
        title,
        skills,
        type,
        workMode: mode,
        experienceMin: expMin,
        experienceMax: expMax,
        salaryMin: sMin,
        salaryMax: sMax,
        location: companies[c].location,
        description: description(title, companies[c].name, skills),
        company: companies[c]._id,
        recruiter: recruiters[c]._id,
        status: i === 14 ? 'closed' : 'open',
        createdAt: new Date(now - i * 1.7 * 86_400_000),
        updatedAt: new Date(now - i * 1.7 * 86_400_000),
      };
    }),
  );

  // Applicants (the demo one has a resume and a few applications in different stages).
  const applicantSeeds = [
    { name: 'Demo Applicant', email: DEMO_APPLICANT, headline: 'Aspiring full-stack developer', location: 'Bengaluru', experienceYears: 0, skills: ['react', 'node.js', 'mongodb', 'javascript'] },
    { name: 'Riya Menon', email: 'riya@example.com', headline: 'Frontend developer', location: 'Kochi', experienceYears: 1, skills: ['react', 'typescript', 'tailwind css'] },
    { name: 'Arjun Verma', email: 'arjun@example.com', headline: 'Backend engineer', location: 'Pune', experienceYears: 2, skills: ['node.js', 'express', 'mongodb'] },
    { name: 'Sneha Iyer', email: 'sneha@example.com', headline: 'CS graduate', location: 'Chennai', experienceYears: 0, skills: ['javascript', 'react', 'java'] },
    { name: 'Kabir Shah', email: 'kabir@example.com', headline: 'Mobile developer', location: 'Mumbai', experienceYears: 2, skills: ['react native', 'redux', 'typescript'] },
  ];
  const applicants = await User.insertMany(applicantSeeds.map((a) => ({ ...a, passwordHash: hash, role: 'applicant' })));
  for (const a of applicants) {
    const fileId = await storePdf(a._id, `${a.name.replace(/\s+/g, '_')}_Resume.pdf`);
    await User.updateOne({ _id: a._id }, { resume: { fileId, fileName: `${a.name.replace(/\s+/g, '_')}_Resume.pdf`, size: tinyPdf.length, uploadedAt: new Date() } });
    a.set('resume', { fileId, fileName: `${a.name.replace(/\s+/g, '_')}_Resume.pdf` });
  }

  const plan: [applicant: number, job: number, stage: Stage][] = [
    [0, 0, 'interview'], [0, 2, 'shortlisted'], [0, 4, 'applied'], [0, 6, 'rejected'],
    [1, 0, 'applied'], [1, 2, 'interview'], [1, 5, 'offer'],
    [2, 0, 'shortlisted'], [2, 3, 'applied'], [2, 13, 'interview'],
    [3, 0, 'applied'], [3, 4, 'shortlisted'], [3, 10, 'applied'],
    [4, 1, 'interview'], [4, 11, 'applied'], [4, 5, 'rejected'],
  ];
  const order: Stage[] = ['applied', 'shortlisted', 'interview', 'offer'];
  for (const [ai, ji, stage] of plan) {
    const a = applicants[ai];
    const j = jobs[ji];
    const steps = stage === 'rejected' ? ['applied', 'rejected'] : order.slice(0, order.indexOf(stage) + 1);
    const start = new Date(j.createdAt as Date).getTime() + 86_400_000;
    const history = steps.map((s, k) => ({ status: s, at: new Date(Math.min(start + k * 86_400_000, now)) }));
    await Application.create({
      createdAt: history[0].at,
      updatedAt: history.at(-1)!.at,
      job: j._id,
      applicant: a._id,
      recruiter: j.recruiter,
      status: stage,
      coverNote: 'I would love to contribute to your team. My projects use a very similar stack.',
      resumeFileId: a.resume?.fileId,
      resumeFileName: a.resume?.fileName,
      history,
    });
    await Job.updateOne({ _id: j._id }, { $inc: { applicantCount: 1 } });
  }
  await Notification.create({ user: applicants[0]._id, text: `Your application for "${jobs[0].title}" moved to: Interview`, link: '/me/applications' });

  log(`[seed] ${companies.length} companies, ${jobs.length} jobs, ${applicants.length} applicants, ${plan.length} applications`);
  log(`[seed] demo logins: ${DEMO_APPLICANT} / ${DEMO_RECRUITER} (read-only), password ${DEMO_PASSWORD}`);
}
