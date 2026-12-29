import { loadEnvConfig } from "@next/env";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

// CLI imports are hoisted: load environment before the pool reads connection options.
loadEnvConfig(process.cwd());

const globalDb = globalThis as unknown as { tameezDb?: Pool };
export const db = globalDb.tameezDb ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX || 10),
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  statement_timeout: 15000,
  application_name: "tameez-live",
});
if (process.env.NODE_ENV !== "production") globalDb.tameezDb = db;
db.on("error", (error) => console.error("PostgreSQL pool error", error.message));

export function query<T extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be configured");
  return db.query<T>(text, values);
}
export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be configured");
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}
