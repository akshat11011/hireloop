'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">Please try again. If it keeps happening, come back in a minute.</p>
      <button className="btn btn-primary mt-6" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}
