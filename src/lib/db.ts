import { Pool } from "pg";
import { applySchema } from "./schema";

// One pool per server process (kept on globalThis so dev reloads don't open new ones).
const g = globalThis as typeof globalThis & { __plentyPool?: Pool };

function createPool() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  // Before the first query, make sure the schema is up to date (see schema.ts).
  // If the database can't be reached, the next query tries again.
  let ready: Promise<void> | null = null;
  const ensure = () =>
    (ready ??= applySchema(process.env.DATABASE_URL ?? "").catch((err) => {
      console.error("[schema] Could not check the schema:", (err as Error).message);
      ready = null;
    }));

  const query = pool.query.bind(pool) as (...args: unknown[]) => Promise<unknown>;
  const connect = pool.connect.bind(pool) as (...args: unknown[]) => Promise<unknown>;
  pool.query = (async (...args: unknown[]) => {
    await ensure();
    return query(...args);
  }) as unknown as Pool["query"];
  pool.connect = (async (...args: unknown[]) => {
    await ensure();
    return connect(...args);
  }) as unknown as Pool["connect"];
  return pool;
}

const pool = g.__plentyPool ?? createPool();

if (process.env.NODE_ENV !== "production") g.__plentyPool = pool;

export default pool;
