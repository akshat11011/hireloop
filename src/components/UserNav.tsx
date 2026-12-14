import Link from 'next/link';
import { getCurrentUser } from '@/server/session';
import { unreadCount } from '@/server/services/profile';
import { logoutAction } from '@/app/actions';

/** Reads the session cookie, so it streams in behind the header's <Suspense>. */
export async function UserNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className="btn">
          Log in
        </Link>
        <Link href="/register" className="btn btn-primary">
          Sign up
        </Link>
      </div>
    );
  }
  const unread = await unreadCount(user.id);
  const links =
    user.role === 'recruiter'
      ? [
          ['/recruiter', 'Dashboard'],
          ['/recruiter/jobs/new', 'Post a job'],
          ['/recruiter/company', 'Company'],
        ]
      : [
          ['/me/applications', 'Applications'],
          ['/me/saved', 'Saved'],
          ['/me/profile', 'Profile'],
        ];
  return (
    <div className="flex items-center gap-3 text-sm">
      <nav aria-label="Account" className="hidden items-center gap-4 font-medium sm:flex">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="hover:text-brand">
            {label}
          </Link>
        ))}
      </nav>
      <Link href="/notifications" className="btn relative px-2.5" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">{unread}</span>
        )}
      </Link>
      <form action={logoutAction}>
        <button className="btn" title={`Signed in as ${user.email}`}>
          Log out
        </button>
      </form>
    </div>
  );
}
