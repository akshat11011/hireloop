import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/server/session';
import { demoLoginAction } from '@/app/actions';
import { LoginForm } from './LoginForm';
import { safeNext } from '@/lib/safeNext';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Log in</h1>
      <Suspense fallback={<div className="card mt-6 h-80 animate-pulse bg-line/30" />}>
        <Login searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Login({ searchParams }: { searchParams: PageProps<'/login'>['searchParams'] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === 'string' ? sp.next : undefined, '');
  if (await getCurrentUser()) redirect(next || '/');
  return (
    <>
      <div className="card mt-6 p-6">
        <LoginForm next={next} />
        <p className="mt-4 text-center text-sm text-muted">
          New here?{' '}
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'} className="font-medium text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </div>
      <section className="card mt-4 p-6" aria-labelledby="demo-heading">
        <h2 id="demo-heading" className="font-semibold">
          Just looking around?
        </h2>
        <p className="mt-1 text-sm text-muted">Try the site with a demo account. No sign-up needed.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <form action={demoLoginAction}>
            <input type="hidden" name="who" value="applicant" />
            <input type="hidden" name="next" value={next} />
            <button className="btn w-full">Demo applicant</button>
          </form>
          <form action={demoLoginAction}>
            <input type="hidden" name="who" value="recruiter" />
            <button className="btn w-full">Demo recruiter</button>
          </form>
        </div>
        <p className="mt-3 text-xs text-muted">The demo recruiter is read-only. Sign up as a recruiter to post jobs and move candidates.</p>
      </section>
    </>
  );
}
