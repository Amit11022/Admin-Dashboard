import dns from 'node:dns';
import mongoose from 'mongoose';

let memoryServer = null;
let dbMode = 'mongodb';
let connectPromise = null;

export function getDbMode() {
  return dbMode;
}

export function resolveMongoUri(explicitUri) {
  return (
    explicitUri ||
    process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    'mongodb://127.0.0.1:27017/admin_dashboard'
  );
}

async function connectWithSrvFallback(targetUri) {
  try {
    await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    if (err?.code === 'ECONNREFUSED' && err?.syscall === 'querySrv') {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 8000 });
      return;
    }
    throw err;
  }
}

export async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectPromise) {
    return connectPromise;
  }

  mongoose.set('strictQuery', true);
  const targetUri = resolveMongoUri(uri);

  connectPromise = (async () => {
    try {
      await connectWithSrvFallback(targetUri);
      dbMode = 'mongodb';
      return mongoose.connection;
    } catch (err) {
      if (process.env.ALLOW_IN_MEMORY_FALLBACK === 'true') {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create();
        const memUri = memoryServer.getUri();
        await mongoose.connect(memUri);
        dbMode = 'memory';
        console.warn(
          `[DB] MongoDB unavailable (${err.message}). Using in-memory MongoDB at ${memUri}`
        );
        return mongoose.connection;
      }
      throw err;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

export async function disconnectDB() {
  connectPromise = null;
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
