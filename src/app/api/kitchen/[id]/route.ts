import { NextRequest, NextResponse } from "next/server";
import { getTableCall, setTicketDone } from "@/lib/storage";
import { currentStaff } from "@/lib/staff";
import { publish } from "@/lib/events";

// "Listo" (done: true) or undo a mistaken one (done: false). The waiter's card for
// that table follows along, so they know when to go and serve.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentStaff(["admin", "kitchen"]);
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const id = parseInt((await params).id);
  const { done } = await req.json().catch(() => ({}));
  if (!Number.isInteger(id) || typeof done !== "boolean") {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const ticket = await setTicketDone(id, done ? user.username : null);
  if (!ticket) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  publish("kitchen_ticket_update", ticket);

  if (ticket.callId) {
    const call = await getTableCall(ticket.callId);
    if (call && !call.resolvedAt) publish("table_call_update", call);
  }
  return NextResponse.json(ticket);
}
