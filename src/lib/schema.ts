import fs from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";

// Brings the database up to db/schema.sql the first time the site touches it,
// so a deploy never depends on how the host starts the app. Every statement is
// idempotent and runs on its own: one that fails is logged and the rest still
// apply (one failing statement must not hold back the columns the site needs).

/** Splits SQL into statements, keeping $$ bodies, quoted strings and comments intact. */
export function splitSql(sql: string): string[] {
  const out: string[] = [];
  let cur = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (sql.startsWith("--", i)) {
      const end = sql.indexOf("\n", i);
      i = end === -1 ? sql.length : end + 1;
      cur += "\n";
      continue;
    }
    if (sql.startsWith("$$", i)) {
      const end = sql.indexOf("$$", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      cur += sql.slice(i, stop);
      i = stop;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
      cur += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === ";") {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
    i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export async function applySchema(connectionString: string) {
  const sql = await fs.readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  const client = new Client({ connectionString });
  await client.connect();
  let failed = 0;
  try {
    for (const statement of splitSql(sql)) {
      try {
        await client.query(statement);
      } catch (err) {
        failed++;
        console.error(`[schema] Failed: ${statement.split("\n")[0]} → ${(err as Error).message}`);
      }
    }
  } finally {
    await client.end();
  }
  console.log(failed ? `[schema] Applied with ${failed} failed statement(s).` : "[schema] Schema ready.");
}
