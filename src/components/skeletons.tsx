export function ListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card h-32 animate-pulse bg-line/30" />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-10" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-1/2 animate-pulse rounded bg-line/60" />
      <div className="card h-64 animate-pulse bg-line/30" />
    </div>
  );
}
