import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import Link from 'next/link';
import { Suspense } from 'react';
import { UserNav } from '@/components/UserNav';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'HireLoop: find developer jobs and hire', template: '%s · HireLoop' },
  description: 'Search developer jobs by skill, location and salary, apply with your resume, and track every application. Recruiters post jobs and manage applicants.',
  openGraph: { siteName: 'HireLoop', type: 'website' },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 btn">
          Skip to content
        </a>
        <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
              <span aria-hidden className="grid size-7 place-items-center rounded-lg bg-brand text-sm text-brand-fg">
                H
              </span>
              HireLoop
            </Link>
            <nav aria-label="Main" className="flex items-center gap-4 text-sm font-medium">
              <Link href="/jobs" className="hover:text-brand">
                Find jobs
              </Link>
            </nav>
            <div className="ml-auto">
              <Suspense fallback={<div className="h-9 w-40 animate-pulse rounded-lg bg-line/60" />}>
                <UserNav />
              </Suspense>
            </div>
          </div>
        </header>
        <div id="main" className="flex-1">
          {children}
        </div>
        <footer className="border-t border-line py-6 text-center text-sm text-muted">
          HireLoop is a portfolio project. Companies and jobs are made-up demo data.
        </footer>
      </body>
    </html>
  );
}
