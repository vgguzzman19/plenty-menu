-- Plenty: full database schema (Postgres).
-- Rebuilt from the original plenty-menu app (storage.ts and its migration
-- files). Every statement is idempotent: running it on the existing
-- production database changes nothing that is already there.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  active BOOLEAN NOT NULL DEFAULT true
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT,
  name_fr TEXT,
  name_ca TEXT,
  emoji TEXT NOT NULL DEFAULT '🍽️',
  "order" INTEGER NOT NULL DEFAULT 0,
  menu TEXT NOT NULL DEFAULT 'food'
);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS name_ca TEXT;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS menu TEXT NOT NULL DEFAULT 'food';

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  name_en TEXT,
  description_en TEXT,
  name_fr TEXT,
  description_fr TEXT,
  name_ca TEXT,
  description_ca TEXT,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL DEFAULT '',
  available BOOLEAN NOT NULL DEFAULT true,
  "order" INTEGER NOT NULL DEFAULT 0,
  allergens TEXT[] NOT NULL DEFAULT '{}',
  badge TEXT DEFAULT NULL
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS name_ca TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS description_ca TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS allergens TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS badge TEXT DEFAULT NULL;

-- Views per product, for the panel's analytics tab
CREATE TABLE IF NOT EXISTS product_stats (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  views INTEGER NOT NULL DEFAULT 0,
  last_viewed_at TIMESTAMPTZ
);

CREATE OR REPLACE FUNCTION increment_product_view(p_id INTEGER) RETURNS void AS $$
  INSERT INTO product_stats (product_id, views, last_viewed_at)
  SELECT p_id, 1, now() WHERE EXISTS (SELECT 1 FROM products WHERE id = p_id)
  ON CONFLICT (product_id)
  DO UPDATE SET views = product_stats.views + 1, last_viewed_at = now();
$$ LANGUAGE sql;

-- "Ready to order" / "the bill" calls from the tables
CREATE TABLE IF NOT EXISTS table_calls (
  id SERIAL PRIMARY KEY,
  table_number INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'order',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT
);
ALTER TABLE table_calls ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'order';
ALTER TABLE table_calls ADD COLUMN IF NOT EXISTS resolved_by TEXT;
-- What the table noted on the menu, sent with the call (snapshot of name and price)
ALTER TABLE table_calls ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS idx_table_calls_pending ON table_calls (created_at) WHERE resolved_at IS NULL;
DROP INDEX IF EXISTS idx_table_calls_one_pending_per_table;
CREATE UNIQUE INDEX IF NOT EXISTS idx_table_calls_one_pending_per_table_type
  ON table_calls (table_number, type) WHERE resolved_at IS NULL;

-- Kitchen tickets: the food part of each nota sent with a call. A table that adds
-- more later gets a new ticket, so the kitchen never misses a round.
CREATE TABLE IF NOT EXISTS kitchen_tickets (
  id SERIAL PRIMARY KEY,
  call_id INTEGER REFERENCES table_calls(id) ON DELETE SET NULL,
  table_number INTEGER NOT NULL,
  items JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at TIMESTAMPTZ,
  done_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_open ON kitchen_tickets (created_at) WHERE done_at IS NULL;

-- Quick survey after asking for the bill
CREATE TABLE IF NOT EXISTS feedback (
  id SERIAL PRIMARY KEY,
  table_number INTEGER NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback (created_at DESC);
