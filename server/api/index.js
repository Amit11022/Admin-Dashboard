import 'dotenv/config';
import { connectDB } from '../src/config/db.js';
import { seedDatabase } from '../src/seed/seedData.js';
import { createApp } from '../src/app.js';

const app = createApp();
let initPromise = null;

async function ensureReady() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await seedDatabase();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req, res) {
  await ensureReady();
  return app(req, res);
}
