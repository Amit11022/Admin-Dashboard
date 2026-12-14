import mongoose from 'mongoose';

let memoryServer = null;
let dbMode = 'mongodb';

export function getDbMode() {
  return dbMode;
}

export async function connectDB(uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/admin_dashboard') {
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    dbMode = 'mongodb';
    return mongoose.connection;
  } catch (err) {
    if (process.env.ALLOW_IN_MEMORY_FALLBACK === 'true') {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      const memUri = memoryServer.getUri();
      await mongoose.connect(memUri);
      dbMode = 'memory';
      console.warn(`[DB] Local MongoDB unavailable (${err.message}). Using in-memory MongoDB at ${memUri}`);
      return mongoose.connection;
    }
    throw err;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
