import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="text-sm font-semibold text-brand">404</p>
      <h1 className="mt-2 text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-muted">The job may have been removed, or the link is wrong.</p>
      <Link href="/jobs" className="btn btn-primary mt-6">
        Browse jobs
      </Link>
    </main>
  );
}
