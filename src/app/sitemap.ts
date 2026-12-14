import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { allOpenJobIds } from '@/server/services/jobs';

const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/** /sitemap.xml: every open job, so search engines can find them. Built per request (not at build time). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const jobs = await allOpenJobIds();
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/jobs`, changeFrequency: 'hourly', priority: 0.9 },
    ...jobs.map((j) => ({ url: `${base}/jobs/${j.id}`, lastModified: j.updatedAt, changeFrequency: 'weekly' as const, priority: 0.7 })),
  ];
}
