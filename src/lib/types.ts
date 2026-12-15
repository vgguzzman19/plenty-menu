// Shared data shapes: safe to import from client components (no database code).

/** admin: everything · employee: waiter (Pedidos) · kitchen: cook (Cocina) */
export type Role = "admin" | "employee" | "kitchen";

export interface User {
  id: number;
  username: string;
  passwordHash: string;
  role: Role;
  active: boolean;
}

export interface Category {
  id: number;
  name: string;
  name_en?: string;
  name_fr?: string;
  name_ca?: string;
  emoji: string;
  order: number;
  menu: "food" | "drinks";
}

export interface Product {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  name_en?: string;
  description_en?: string;
  name_fr?: string;
  description_fr?: string;
  name_ca?: string;
  description_ca?: string;
  price: number;
  imageUrl: string;
  available: boolean;
  order: number;
  allergens: string[];
  badge?: string | null;
}

export type TableCallType = "order" | "bill";

/** A line of the guest's nota sent with the call: name and price as they were then. */
export interface TableCallItem {
  productId: number;
  name: string;
  price: number;
  qty: number;
  /** Which side makes it: the kitchen (food) or the bar (drinks). */
  menu?: "food" | "drinks";
  /** Paid extras added to this dish (each counted once per unit). */
  extras?: { productId: number; name: string; price: number }[];
  /** Free options picked for this dish (sin gluten, vegano…). */
  options?: string[];
  /** Ingredients the guest wants left out, as the carta names them in Spanish. */
  removed?: string[];
  /** The guest's note for the kitchen. */
  note?: string;
}

export interface TableCall {
  id: number;
  tableNumber: number;
  type: TableCallType;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  items: TableCallItem[];
  /** Kitchen tickets of this call still cooking, and those ready to serve. */
  kitchen: { pending: number; ready: number };
}

export interface KitchenTicket {
  id: number;
  callId: number | null;
  tableNumber: number;
  items: TableCallItem[];
  createdAt: string;
  doneAt: string | null;
  doneBy: string | null;
}

export interface Feedback {
  id: number;
  tableNumber: number;
  rating: number;
  comment: string | null;
  createdAt: string;
}
