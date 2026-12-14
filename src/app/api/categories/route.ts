import { NextRequest, NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { getCategories, createCategory } from "@/lib/storage";
import { verifyToken } from "@/lib/auth";
import { publish } from "@/lib/events";

async function requireAdmin() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload || payload.role !== "admin") return null;
  return payload;
}

export async function GET() {
  await connection();
  return NextResponse.json(await getCategories());
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { name, emoji, order, menu } = await req.json();
  if (!name) return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });
  const cat = await createCategory({ name, emoji: emoji || "🍽️", order: order ?? 0, menu: menu ?? "food" });
  publish("category_insert", cat);
  return NextResponse.json(cat, { status: 201 });
}
