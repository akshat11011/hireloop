import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { getProfile } from '@/server/services/profile';
import { PageSkeleton } from '@/components/skeletons';
import { fileSize, formatDate } from '@/lib/format';
import { safeNext } from '@/lib/safeNext';
import { logoutEverywhereAction } from '@/app/actions';
import { ProfileForm, ResumeForm } from './ProfileForms';

export const metadata: Metadata = { title: 'My profile', robots: { index: false } };

export default function ProfilePage({ searchParams }: PageProps<'/me/profile'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Profile searchParams={searchParams} />
    </Suspense>
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<'/me/profile'>['searchParams'] }) {
  const user = await requireUser('applicant', '/me/profile');
  const profile = await getProfile(user.id);
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === 'string' ? sp.next : undefined, '');

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold">My profile</h1>
      {next && profile.resume && (
        <p role="status" className="rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok">
          Resume ready.{' '}
          <Link href={next} className="font-semibold underline">
            Go back to the job and apply →
          </Link>
        </p>
      )}

      <section className="card p-6" aria-labelledby="resume-heading">
        <h2 id="resume-heading" className="font-semibold">
          Resume
        </h2>
        {profile.resume ? (
          <p className="mt-2 text-sm">
            <a href="/api/resumes/me" target="_blank" rel="noopener" className="font-medium text-brand hover:underline">
              {profile.resume.fileName}
            </a>{' '}
            <span className="text-muted">
              · {fileSize(profile.resume.size)} · uploaded {formatDate(profile.resume.uploadedAt)}
            </span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">No resume yet. You need one to apply.</p>
        )}
        <ResumeForm hasResume={Boolean(profile.resume)} />
      </section>

      <section className="card p-6" aria-labelledby="details-heading">
        <h2 id="details-heading" className="mb-4 font-semibold">
          Details recruiters see
        </h2>
        <ProfileForm profile={profile} />
      </section>

      <section className="card p-6" aria-labelledby="security-heading">
        <h2 id="security-heading" className="font-semibold">
          Security
        </h2>
        <p className="mt-1 text-sm text-muted">Signed in as {profile.email}. Lost a device? Log out of every browser at once.</p>
        <form action={logoutEverywhereAction} className="mt-3">
          <button className="btn">Log out everywhere</button>
        </form>
      </section>
    </main>
  );
}
