import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongoose: MongooseCache | undefined;
}

// Global é usado aqui para manter a conexão ativa entre os recarregamentos do Next.js em desenvolvimento.
const cached: MongooseCache = global.mongoose ?? (global.mongoose = { conn: null, promise: null });

async function connectDB() {
  const MONGODB_URI = process.env.MONGODB_URI;

  if (!MONGODB_URI) {
    throw new Error('Por favor, defina a variável MONGODB_URI no arquivo .env.local');
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const isLocal = MONGODB_URI.startsWith('mongodb://127.0.0.1') || MONGODB_URI.startsWith('mongodb://localhost');
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: isLocal ? 1500 : 5000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectDB;