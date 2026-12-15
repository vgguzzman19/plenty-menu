import "server-only";
import pool from "@/lib/db";
import { mergeLines } from "@/lib/lines";
import type { User, Category, Product, TableCall, TableCallItem, TableCallType, Feedback, KitchenTicket } from "@/lib/types";

export type { User, Category, Product, TableCall, TableCallItem, TableCallType, Feedback, KitchenTicket, Role } from "@/lib/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCategory(row: any): Category {
  return {
    id: row.id,
    name: row.name,
    name_en: row.name_en ?? undefined,
    name_fr: row.name_fr ?? undefined,
    name_ca: row.name_ca ?? undefined,
    emoji: row.emoji,
    order: row.order,
    menu: row.menu ?? "food",
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapProduct(row: any): Product {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    name_en: row.name_en ?? undefined,
    description_en: row.description_en ?? undefined,
    name_fr: row.name_fr ?? undefined,
    description_fr: row.description_fr ?? undefined,
    name_ca: row.name_ca ?? undefined,
    description_ca: row.description_ca ?? undefined,
    price: Number(row.price),
    imageUrl: row.image_url,
    available: row.available,
    order: row.order,
    allergens: Array.isArray(row.allergens) ? row.allergens : [],
    badge: row.badge ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapUser(row: any): User {
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    role: row.role,
    active: row.active ?? true,
  };
}

export async function getCategories(): Promise<Category[]> {
  const { rows } = await pool.query('SELECT * FROM categories ORDER BY "order"');
  return rows.map(mapCategory);
}

export async function getProducts(categoryId?: number): Promise<Product[]> {
  const { rows } = categoryId
    ? await pool.query('SELECT * FROM products WHERE category_id = $1 ORDER BY "order"', [categoryId])
    : await pool.query('SELECT * FROM products ORDER BY "order"');
  return rows.map(mapProduct);
}

export async function getUsers(): Promise<User[]> {
  const { rows } = await pool.query("SELECT * FROM users");
  return rows.map(mapUser);
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
  return rows[0] ? mapUser(rows[0]) : undefined;
}

export async function getUserById(id: number): Promise<User | undefined> {
  const { rows } = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  return rows[0] ? mapUser(rows[0]) : undefined;
}

export async function createUser(data: Omit<User, "id" | "active">): Promise<User> {
  const { rows } = await pool.query(
    "INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) RETURNING *",
    [data.username, data.passwordHash, data.role]
  );
  return mapUser(rows[0]);
}

export async function setUserActive(id: number, active: boolean): Promise<User | null> {
  const { rows } = await pool.query(
    "UPDATE users SET active = $1 WHERE id = $2 RETURNING *",
    [active, id]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function setUserPassword(id: number, passwordHash: string): Promise<User | null> {
  const { rows } = await pool.query(
    "UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING *",
    [passwordHash, id]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function deleteUser(id: number): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM users WHERE id = $1", [id]);
  return (rowCount ?? 0) > 0;
}

export async function createCategory(data: Omit<Category, "id">): Promise<Category> {
  const { rows } = await pool.query(
    `INSERT INTO categories (name, name_en, name_fr, name_ca, emoji, "order", menu)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [data.name, data.name_en, data.name_fr, data.name_ca, data.emoji, data.order, data.menu ?? "food"]
  );
  return mapCategory(rows[0]);
}

export async function updateCategory(id: number, data: Partial<Omit<Category, "id">>): Promise<Category | null> {
  const columns: Record<string, unknown> = {
    name: data.name,
    name_en: data.name_en,
    name_fr: data.name_fr,
    name_ca: data.name_ca,
    emoji: data.emoji,
    order: data.order,
    menu: data.menu,
  };

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [key, value] of Object.entries(columns)) {
    if (value === undefined) continue;
    const col = key === "order" ? '"order"' : key;
    fields.push(`${col} = $${i++}`);
    values.push(value);
  }

  if (fields.length === 0) {
    const { rows } = await pool.query("SELECT * FROM categories WHERE id = $1", [id]);
    return rows[0] ? mapCategory(rows[0]) : null;
  }

  values.push(id);
  const { rows } = await pool.query(
    `UPDATE categories SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] ? mapCategory(rows[0]) : null;
}

export async function deleteCategory(id: number): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM categories WHERE id = $1", [id]);
  return (rowCount ?? 0) > 0;
}

export async function createProduct(data: Omit<Product, "id">): Promise<Product> {
  const { rows } = await pool.query(
    `INSERT INTO products
       (category_id, name, description, name_en, description_en, name_fr, description_fr,
        name_ca, description_ca, price, image_url, available, "order", allergens, badge)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      data.categoryId,
      data.name,
      data.description,
      data.name_en,
      data.description_en,
      data.name_fr,
      data.description_fr,
      data.name_ca,
      data.description_ca,
      data.price,
      data.imageUrl,
      data.available,
      data.order,
      data.allergens ?? [],
      data.badge ?? null,
    ]
  );
  return mapProduct(rows[0]);
}

export async function updateProduct(id: number, data: Partial<Omit<Product, "id">>): Promise<Product | null> {
  const columns: Record<string, unknown> = {
    category_id: data.categoryId,
    name: data.name,
    description: data.description,
    name_en: data.name_en,
    description_en: data.description_en,
    name_fr: data.name_fr,
    description_fr: data.description_fr,
    name_ca: data.name_ca,
    description_ca: data.description_ca,
    price: data.price,
    image_url: data.imageUrl,
    available: data.available,
    order: data.order,
    allergens: data.allergens,
    badge: data.badge,
  };

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [key, value] of Object.entries(columns)) {
    if (value === undefined) continue;
    const col = key === "order" ? '"order"' : key;
    fields.push(`${col} = $${i++}`);
    values.push(value);
  }

  if (fields.length === 0) {
    const { rows } = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
    return rows[0] ? mapProduct(rows[0]) : null;
  }

  values.push(id);
  const { rows } = await pool.query(
    `UPDATE products SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] ? mapProduct(rows[0]) : null;
}

export async function deleteProduct(id: number): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM products WHERE id = $1", [id]);
  return (rowCount ?? 0) > 0;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTableCall(row: any): TableCall {
  return {
    id: row.id,
    tableNumber: row.table_number,
    type: row.type === "bill" ? "bill" : "order",
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    resolvedBy: row.resolved_by ?? null,
    items: Array.isArray(row.items) ? row.items : [],
    kitchen: { pending: Number(row.kitchen_pending ?? 0), ready: Number(row.kitchen_ready ?? 0) },
  };
}

// Every read of a call carries how its kitchen tickets are doing.
const CALL_SELECT = `SELECT tc.*,
  (SELECT count(*) FROM kitchen_tickets k WHERE k.call_id = tc.id AND k.done_at IS NULL) AS kitchen_pending,
  (SELECT count(*) FROM kitchen_tickets k WHERE k.call_id = tc.id AND k.done_at IS NOT NULL) AS kitchen_ready
  FROM table_calls tc`;

export async function getTableCall(id: number): Promise<TableCall | null> {
  const { rows } = await pool.query(`${CALL_SELECT} WHERE tc.id = $1`, [id]);
  return rows[0] ? mapTableCall(rows[0]) : null;
}

export async function createTableCall(tableNumber: number, type: TableCallType = "order", items: TableCallItem[] = []): Promise<TableCall> {
  const { rows } = await pool.query(
    "INSERT INTO table_calls (table_number, type, items) VALUES ($1, $2, $3) RETURNING *",
    [tableNumber, type, JSON.stringify(items)]
  );
  return (await getTableCall(rows[0].id))!;
}

// Another phone at the same table sends its nota while the call is still pending:
// its lines join the same call (same dish adds up) instead of opening a second one.
export async function addItemsToCall(id: number, items: TableCallItem[]): Promise<TableCall | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("SELECT * FROM table_calls WHERE id = $1 AND resolved_at IS NULL FOR UPDATE", [id]);
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    const merged = mergeLines([...mapTableCall(rows[0]).items, ...items]);
    const updated = await client.query("UPDATE table_calls SET items = $1 WHERE id = $2 RETURNING *", [
      JSON.stringify(merged),
      id,
    ]);
    await client.query("COMMIT");
    return getTableCall(updated.rows[0].id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Si varios móviles de la misma mesa avisan a la vez, solo debe llegar un
// aviso al personal — esto detecta si ya hay uno sin atender para esa mesa y
// tipo (pedir y pedir la cuenta son independientes entre sí).
export async function getPendingCallForTable(tableNumber: number, type: TableCallType = "order"): Promise<TableCall | null> {
  const { rows } = await pool.query(
    `${CALL_SELECT} WHERE tc.table_number = $1 AND tc.type = $2 AND tc.resolved_at IS NULL ORDER BY tc.created_at DESC LIMIT 1`,
    [tableNumber, type]
  );
  return rows[0] ? mapTableCall(rows[0]) : null;
}

export async function getPendingTableCalls(): Promise<TableCall[]> {
  const { rows } = await pool.query(
    `${CALL_SELECT} WHERE tc.resolved_at IS NULL ORDER BY tc.created_at ASC`
  );
  return rows.map(mapTableCall);
}

// Historial de las últimas 24h — es una ventana móvil, no hace falta borrar
// nada a mano: las entradas más viejas dejan de aparecer solas.
export async function getRecentResolvedCalls(): Promise<TableCall[]> {
  const { rows } = await pool.query(
    `${CALL_SELECT} WHERE tc.resolved_at IS NOT NULL AND tc.resolved_at > now() - interval '24 hours' ORDER BY tc.resolved_at DESC`
  );
  return rows.map(mapTableCall);
}

export async function resetResolvedCalls(): Promise<void> {
  await pool.query("DELETE FROM table_calls WHERE resolved_at IS NOT NULL");
}

export async function resolveTableCall(id: number, resolvedBy: string): Promise<TableCall | null> {
  const { rows } = await pool.query(
    "UPDATE table_calls SET resolved_at = now(), resolved_by = $1 WHERE id = $2 RETURNING *",
    [resolvedBy, id]
  );
  return rows[0] ? getTableCall(rows[0].id) : null;
}

/* ── Kitchen tickets ───────────────────────────────────────────────────── */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTicket(row: any): KitchenTicket {
  return {
    id: row.id,
    callId: row.call_id ?? null,
    tableNumber: row.table_number,
    items: Array.isArray(row.items) ? row.items : [],
    createdAt: row.created_at,
    doneAt: row.done_at ?? null,
    doneBy: row.done_by ?? null,
  };
}

// Several people at one table often order seconds apart: while that table's
// ticket is still cooking and recent, the new dishes join it instead of making
// a second card for the kitchen.
export async function createKitchenTicket(callId: number, tableNumber: number, items: TableCallItem[]): Promise<KitchenTicket> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: open } = await client.query(
      "SELECT * FROM kitchen_tickets WHERE table_number = $1 AND done_at IS NULL AND created_at > now() - interval '5 minutes' ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
      [tableNumber]
    );
    const { rows } = open[0]
      ? await client.query("UPDATE kitchen_tickets SET items = $2 WHERE id = $1 RETURNING *", [
          open[0].id,
          JSON.stringify(mergeLines([...mapTicket(open[0]).items, ...items])),
        ])
      : await client.query("INSERT INTO kitchen_tickets (call_id, table_number, items) VALUES ($1, $2, $3) RETURNING *", [
          callId,
          tableNumber,
          JSON.stringify(items),
        ]);
    await client.query("COMMIT");
    return mapTicket(rows[0]);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// What the kitchen has to cook (oldest first), and the last ones it sent out,
// so a mistaken "Listo" can be undone.
export async function getKitchenBoard(): Promise<{ open: KitchenTicket[]; done: KitchenTicket[] }> {
  const [open, done] = await Promise.all([
    pool.query("SELECT * FROM kitchen_tickets WHERE done_at IS NULL ORDER BY created_at ASC"),
    pool.query("SELECT * FROM kitchen_tickets WHERE done_at IS NOT NULL AND done_at > now() - interval '12 hours' ORDER BY done_at DESC LIMIT 8"),
  ]);
  return { open: open.rows.map(mapTicket), done: done.rows.map(mapTicket) };
}

export async function setTicketDone(id: number, doneBy: string | null): Promise<KitchenTicket | null> {
  const { rows } = await pool.query(
    doneBy
      ? "UPDATE kitchen_tickets SET done_at = now(), done_by = $2 WHERE id = $1 RETURNING *"
      : "UPDATE kitchen_tickets SET done_at = NULL, done_by = NULL WHERE id = $1 AND $2::text IS NULL RETURNING *",
    [id, doneBy]
  );
  return rows[0] ? mapTicket(rows[0]) : null;
}

/* ─────────────────────────────────────────────
   Feedback — encuesta rápida al pedir la cuenta
───────────────────────────────────────────── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapFeedback(row: any): Feedback {
  return {
    id: row.id,
    tableNumber: row.table_number,
    rating: row.rating,
    comment: row.comment ?? null,
    createdAt: row.created_at,
  };
}

export async function createFeedback(tableNumber: number, rating: number, comment: string | null): Promise<Feedback> {
  const { rows } = await pool.query(
    "INSERT INTO feedback (table_number, rating, comment) VALUES ($1, $2, $3) RETURNING *",
    [tableNumber, rating, comment]
  );
  return mapFeedback(rows[0]);
}

export async function getRecentFeedback(): Promise<Feedback[]> {
  const { rows } = await pool.query("SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200");
  return rows.map(mapFeedback);
}

export async function resetFeedback(): Promise<void> {
  await pool.query("DELETE FROM feedback");
}
