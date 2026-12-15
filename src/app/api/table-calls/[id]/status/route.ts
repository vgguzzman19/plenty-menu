import { NextRequest, NextResponse } from "next/server";
import { getTableCall } from "@/lib/storage";

// Público: el móvil que envió el pedido consulta cómo va. Solo devuelve el
// estado (nada de mesa ni platos), así que no expone datos de otras mesas.
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const call = await getTableCall(id);
  if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const state = call.resolvedAt
    ? "served"
    : call.kitchen.pending > 0
      ? "kitchen"
      : call.kitchen.ready > 0
        ? "ready"
        : "sent";
  return NextResponse.json({ state }, { headers: { "Cache-Control": "no-store" } });
}
