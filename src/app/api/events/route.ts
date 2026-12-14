import { connection } from "next/server";
import { cookies } from "next/headers";
import { subscribe } from "@/lib/events";
import { verifyToken } from "@/lib/auth";

// What any guest's menu may hear. Everything else (table calls with their orders,
// kitchen tickets, feedback, views) goes only to signed-in staff.
const PUBLIC_EVENTS = new Set([
  "product_insert",
  "product_update",
  "product_delete",
  "category_insert",
  "category_update",
  "category_delete",
  "stats_reset",
]);
const STAFF_ROLES = new Set(["admin", "employee", "kitchen"]);

// Server-sent events: the menu and the staff panel stay in sync in real time.
export async function GET() {
  await connection();
  const token = (await cookies()).get("token")?.value;
  const payload = token ? await verifyToken(token) : null;
  const staff = !!payload && STAFF_ROLES.has(payload.role);
  const encoder = new TextEncoder();
  let unsubscribe: () => void;
  let pingId: ReturnType<typeof setInterval>;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, payload: unknown) => {
        if (!staff && !PUBLIC_EVENTS.has(event)) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`));
      };
      unsubscribe = subscribe(send);
      pingId = setInterval(() => {
        controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 25000);
    },
    cancel() {
      clearInterval(pingId);
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
