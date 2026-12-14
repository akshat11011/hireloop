import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/server/session';
import { notifications } from '@/server/services/profile';
import { ListSkeleton } from '@/components/skeletons';
import { timeAgo } from '@/lib/format';
import { markNotificationsReadAction } from '@/app/actions';
import { requestNow } from '@/server/clock';

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } };

export default function NotificationsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Suspense fallback={<ListSkeleton count={3} />}>
        <Notifications />
      </Suspense>
    </main>
  );
}

async function Notifications() {
  const user = await requireUser(undefined, '/notifications');
  const items = await notifications(user.id);
  const now = await requestNow();
  const unread = items.some((n) => !n.read);
  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {unread && (
          <form action={markNotificationsReadAction}>
            <button className="btn text-sm">Mark all as read</button>
          </form>
        )}
      </div>
      {items.length === 0 ? (
        <p className="card p-8 text-center text-muted">Nothing yet. You&apos;ll hear here when an application moves.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {items.map((n) => (
            <li key={n.id} className="flex items-start gap-3 p-4">
              <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-brand'}`} />
              <div className="flex-1">
                <p className={n.read ? 'text-muted' : 'font-medium'}>
                  {n.link ? (
                    <Link href={n.link} className="hover:text-brand">
                      {n.text}
                    </Link>
                  ) : (
                    n.text
                  )}
                  {!n.read && <span className="sr-only"> (unread)</span>}
                </p>
                <p className="text-xs text-muted">{timeAgo(n.createdAt, now)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
