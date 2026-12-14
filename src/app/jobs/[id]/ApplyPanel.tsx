import Link from 'next/link';
import { getCurrentUser } from '@/server/session';
import { myApplicationFor } from '@/server/services/applications';
import { getProfile, savedJobIds } from '@/server/services/profile';
import type { JobDTO } from '@/server/dto';
import { STAGE_TEXT, formatDate } from '@/lib/format';
import { ApplyForm, SaveButton } from './ApplyForm';

/** The part of the job page that depends on who is looking. Reads the cookie, so it streams in. */
export async function ApplyPanel({ job }: { job: JobDTO }) {
  const user = await getCurrentUser();
  const next = encodeURIComponent(`/jobs/${job.id}`);

  if (!user) {
    return (
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Interested?</h2>
        <p className="text-sm text-muted">Log in or create a free account to apply with your resume.</p>
        <Link href={`/login?next=${next}`} className="btn btn-primary w-full">
          Log in to apply
        </Link>
        <Link href={`/register?next=${next}`} className="btn w-full">
          Create an account
        </Link>
      </section>
    );
  }

  if (user.role === 'recruiter') {
    const mine = job.recruiterId === user.id;
    return (
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">{mine ? 'Your job post' : 'Recruiter view'}</h2>
        {mine ? (
          <>
            <Link href={`/recruiter/jobs/${job.id}`} className="btn btn-primary w-full">
              View applicants ({job.applicantCount})
            </Link>
            <Link href={`/recruiter/jobs/${job.id}/edit`} className="btn w-full">
              Edit job
            </Link>
          </>
        ) : (
          <p className="text-sm text-muted">Recruiter accounts can&apos;t apply to jobs.</p>
        )}
      </section>
    );
  }

  const [application, profile, saved] = await Promise.all([myApplicationFor(user.id, job.id), getProfile(user.id), savedJobIds(user.id)]);

  return (
    <section className="card space-y-4 p-5">
      {application ? (
        <>
          <h2 className="font-semibold">You applied</h2>
          <p className="text-sm">
            Status: <strong>{STAGE_TEXT[application.status]}</strong>
            <br />
            <span className="text-muted">Applied {formatDate(application.createdAt)}</span>
          </p>
          <Link href="/me/applications" className="btn w-full">
            Track my applications
          </Link>
        </>
      ) : job.status === 'closed' ? (
        <p className="text-sm text-muted">Applications are closed.</p>
      ) : profile.resume ? (
        <>
          <h2 className="font-semibold">Apply for this job</h2>
          <ApplyForm jobId={job.id} resumeName={profile.resume.fileName} />
        </>
      ) : (
        <>
          <h2 className="font-semibold">Apply for this job</h2>
          <p className="text-sm text-muted">Upload your resume (PDF) once, then apply to any job in one click.</p>
          <Link href={`/me/profile?next=${next}`} className="btn btn-primary w-full">
            Upload resume
          </Link>
        </>
      )}
      <SaveButton jobId={job.id} initiallySaved={saved.includes(job.id)} />
    </section>
  );
}
