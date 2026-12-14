// Creates (or updates) the Plenty schema, and with --seed loads the menu
// snapshot in db/seed.json into an EMPTY database. Never touches a database
// that already has categories.
//   DATABASE_URL=postgres://... node scripts/db-setup.mjs [--seed]
import fs from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(fs.readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
console.log("Schema ready.");

if (process.argv.includes("--seed")) {
  const { rows } = await client.query("SELECT count(*)::int AS n FROM categories");
  if (rows[0].n > 0) {
    console.log("Categories already exist: seed skipped.");
  } else {
    const seed = JSON.parse(fs.readFileSync(new URL("../db/seed.json", import.meta.url), "utf8"));
    await client.query("BEGIN");
    for (const c of seed.categories) {
      await client.query(
        `INSERT INTO categories (id, name, name_en, name_fr, name_ca, emoji, "order", menu) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [c.id, c.name, c.name_en, c.name_fr, c.name_ca, c.emoji, c.order, c.menu],
      );
    }
    for (const p of seed.products) {
      await client.query(
        `INSERT INTO products (id, category_id, name, description, name_en, description_en, name_fr, description_fr,
           name_ca, description_ca, price, image_url, available, "order", allergens, badge)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [p.id, p.categoryId, p.name, p.description ?? "", p.name_en, p.description_en, p.name_fr, p.description_fr,
         p.name_ca, p.description_ca, p.price, p.imageUrl ?? "", p.available !== false, p.order ?? 0, p.allergens ?? [], p.badge ?? null],
      );
    }
    await client.query(`SELECT setval('categories_id_seq', (SELECT max(id) FROM categories))`);
    await client.query(`SELECT setval('products_id_seq', (SELECT max(id) FROM products))`);
    await client.query("COMMIT");
    console.log(`Seeded ${seed.categories.length} categories and ${seed.products.length} products.`);
  }
}
await client.end();
