import 'server-only';
import { cache } from 'react';
import { io } from 'next/cache';

/**
 * "Now" for this request, read once so every "3 days ago" on a page uses the same moment.
 * io() tells Next.js this value is per request, so it is never frozen into the prerendered page.
 */
export const requestNow = cache(async () => {
  await io();
  return Date.now();
});
