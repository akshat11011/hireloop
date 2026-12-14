import mongoose from 'mongoose';
import { afterAll, beforeEach, vi } from 'vitest';
import { db } from '@/server/db';

// next/cache's io() needs a Next.js request; outside one it's a no-op for our purposes.
vi.mock('next/cache', () => ({ io: async () => {}, cacheLife: () => {}, cacheTag: () => {}, updateTag: () => {}, refresh: () => {} }));

beforeEach(async () => {
  await db();
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
});
