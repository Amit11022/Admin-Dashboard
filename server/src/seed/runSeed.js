import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

async function run() {
  try {
    await connectDB();
    const force = process.argv.includes('--force');
    const result = await seedDatabase({ force });
    console.log('[Seed]', result);
  } finally {
    await disconnectDB();
  }
}

run().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
