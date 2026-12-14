import 'dotenv/config';
import { connectDB } from './config/db.js';
import { seedDatabase } from './seed/seedData.js';
import { createApp } from './app.js';

const PORT = Number.parseInt(process.env.PORT, 10) || 5000;

async function start() {
  await connectDB();
  const seedResult = await seedDatabase();
  if (seedResult.seeded) {
    console.log('[Seed] Initialized database:', seedResult);
  }

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[API] Admin Dashboard server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
