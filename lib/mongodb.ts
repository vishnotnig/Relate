import { MongoClient, Db } from "mongodb";

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

export async function getClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Invalid/Missing environment variable: "MONGODB_URI"');
  }

  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri);
    global._mongoClientPromise = client.connect();
  }
  return global._mongoClientPromise;
}

/** Convenience: returns the `relate` database directly. */
export async function getDb(): Promise<Db> {
  const client = await getClient();
  return client.db();
}

/**
 * Create indexes that support the memory graph schema.
 * Safe to call multiple times — createIndex is idempotent.
 */
export async function ensureIndexes(): Promise<void> {
  const db = await getDb();
  const col = db.collection("memories");

  await Promise.all([
    // Single-field indexes
    col.createIndex({ createdAt: -1 }),
    col.createIndex({ eventTime: -1 }),
    col.createIndex({ importance: -1 }),
    col.createIndex({ userId: 1 }),
    col.createIndex({ memoryType: 1 }),
    col.createIndex({ "entities.entityId": 1 }),
    col.createIndex({ "entities.namespace": 1 }),
    col.createIndex({ sentiment: 1 }),

    // Compound indexes (v4)
    col.createIndex({ userId: 1, createdAt: -1 }, { name: "userId_createdAt" }),
    col.createIndex({ userId: 1, memoryType: 1 }, { name: "userId_memoryType" }),
    col.createIndex({ userId: 1, "entities.entityId": 1 }, { name: "userId_entityId" }),
    col.createIndex({ userId: 1, "entities.canonicalId": 1 }, { name: "userId_canonicalId" }),
  ]);
}

/** @deprecated Use getClient() or getDb() — kept for compatibility */
export default getClient;
