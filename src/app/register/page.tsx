import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/server/session';
import { RegisterForm } from './RegisterForm';
import { safeNext } from '@/lib/safeNext';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export default function RegisterPage({ searchParams }: PageProps<'/register'>) {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Create your account</h1>
      <Suspense fallback={<div className="card mt-6 h-96 animate-pulse bg-line/30" />}>
        <Register searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Register({ searchParams }: { searchParams: PageProps<'/register'>['searchParams'] }) {
  if (await getCurrentUser()) redirect('/');
  const sp = await searchParams;
  return (
    <div className="card mt-6 p-6">
      <RegisterForm initialRole={sp.role === 'recruiter' ? 'recruiter' : 'applicant'} next={safeNext(typeof sp.next === 'string' ? sp.next : undefined, '')} />
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
