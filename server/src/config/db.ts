import mongoose from 'mongoose';

const globalForMongoose = globalThis as typeof globalThis & {
  __vibeleaseDbPromise?: Promise<typeof mongoose>;
};

export async function connectDb(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!globalForMongoose.__vibeleaseDbPromise) {
    globalForMongoose.__vibeleaseDbPromise = mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
    });
  }
  try {
    await globalForMongoose.__vibeleaseDbPromise;
  } catch (err) {
    globalForMongoose.__vibeleaseDbPromise = undefined;
    throw err;
  }
}

export async function disconnectDb(): Promise<void> {
  globalForMongoose.__vibeleaseDbPromise = undefined;
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
}
