import { Pool } from "pg";

// One pool per server process (kept on globalThis so dev reloads don't open new ones).
const g = globalThis as typeof globalThis & { __plentyPool?: Pool };

const pool = g.__plentyPool ?? new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") g.__plentyPool = pool;

export default pool;
