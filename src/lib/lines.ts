import type { Category, Product, TableCallItem } from "./types";

// A dish on the nota can carry paid extras, free options and a note. These
// helpers are shared by the carta, the server and the panel so they all agree
// on what makes two lines "the same" and what a line costs.

export const NOTE_MAX = 140;

/** Extras: food categories named "Extras…" with priced products. */
export const isExtrasCat = (c: Pick<Category, "name" | "menu">) => c.menu === "food" && /extra/i.test(c.name);

/** Options: food categories where every product is free (shown as tags on the carta). */
export function optionCatIds(categories: Category[], products: Product[]) {
  return new Set(
    categories
      .filter((c) => {
        const own = products.filter((p) => p.categoryId === c.id);
        return c.menu === "food" && own.length > 0 && own.every((p) => p.price === 0);
      })
      .map((c) => c.id),
  );
}

/** "Sin gluten ✓" reads better as "Sin gluten" on a chip or a ticket. */
export const cleanOption = (name: string) => name.replace(/\s*[✓✔]\s*$/u, "").trim();

type Shape = { productId: number; extras?: { productId: number }[] | number[]; options?: string[] | number[]; note?: string };
const ids = (xs: Shape["extras"]) => (xs ?? []).map((x) => (typeof x === "number" ? x : x.productId)).sort((a, b) => a - b);

export function lineKey(it: Shape) {
  return [it.productId, ids(it.extras).join(","), [...(it.options ?? [])].map(String).sort().join(","), (it.note ?? "").trim().toLowerCase()].join("|");
}

export const unitPrice = (it: Pick<TableCallItem, "price" | "extras">) => it.price + (it.extras ?? []).reduce((s, x) => s + x.price, 0);

/** Same dish with the same extras, options and note adds up; anything different stays its own line. */
export function mergeLines(lines: TableCallItem[]) {
  const merged = new Map<string, TableCallItem>();
  for (const it of lines) {
    const key = lineKey(it);
    const prev = merged.get(key);
    merged.set(key, prev ? { ...prev, qty: prev.qty + it.qty } : { ...it });
  }
  return [...merged.values()];
}
