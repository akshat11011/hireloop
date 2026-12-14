/**
 * Fill a real database with the demo data.
 *   MONGODB_URI=... npm run seed            (only if it has no jobs yet)
 *   MONGODB_URI=... npm run seed -- --reset (wipe HireLoop's collections first)
 */
import mongoose from 'mongoose';
import { seedDatabase } from '../src/server/seed';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI first');
  await mongoose.connect(uri);
  await seedDatabase({ reset: process.argv.includes('--reset') });
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
