import 'server-only';
import mongoose from 'mongoose';
import { io } from 'next/cache';

/**
 * One connection per server process. In development Next.js reloads modules on every change,
 * so the connection promise lives on globalThis instead of in a module variable.
 * With no MONGODB_URI outside production, a throwaway in-memory MongoDB (with demo data) is used.
 */
const g = globalThis as unknown as { __hlDb?: Promise<typeof mongoose> };

async function connect() {
  mongoose.set('strictQuery', true);
  let uri = process.env.MONGODB_URI;
  let fresh = false;
  if (!uri) {
    if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const server = await MongoMemoryServer.create();
    uri = server.getUri('hireloop');
    fresh = true;
    console.log('[db] no MONGODB_URI: using an in-memory MongoDB (data resets on restart)');
  }
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  if (fresh || process.env.SEED_IF_EMPTY === 'true') {
    const { seedDatabase } = await import('./seed');
    // On Vercel two cold instances can start together; the second one hits the unique email index.
    // The site must still work, so a seeding failure is logged, never thrown.
    await seedDatabase({ quiet: fresh }).catch((err) => console.error('[seed] skipped:', err.message));
  }
  return conn;
}

export async function db() {
  // Database work is per-request I/O (the driver reads the clock, opens sockets...). io() tells
  // Next.js so: it waits for a real request instead of trying to bake the result into a prerender.
  // Inside 'use cache' functions it does nothing, so cached reads still work.
  await io();
  g.__hlDb ??= connect().catch((err) => {
    g.__hlDb = undefined; // allow a retry on the next request
    throw err;
  });
  return g.__hlDb;
}
