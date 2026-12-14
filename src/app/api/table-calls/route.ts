import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  addItemsToCall,
  createKitchenTicket,
  createTableCall,
  getCategories,
  getPendingCallForTable,
  getPendingTableCalls,
  getProducts,
  getTableCall,
  getUserById,
  type TableCallItem,
  type TableCallType,
} from "@/lib/storage";
import { verifyToken } from "@/lib/auth";
import { publish } from "@/lib/events";
import { isNearVenue } from "@/lib/venue";
import { checkTestPassword, clientIp } from "@/lib/testAccess";

// Público — cualquier cliente de la carta puede avisar que está listo para pedir
// o pedir la cuenta, pero solo desde el local: el móvil manda su ubicación y
// aquí se vuelve a comprobar (no basta con la comprobación de la web, que se
// puede saltar).
// Si varias personas de la misma mesa avisan por separado, solo se crea un
// aviso de cada tipo: el resto recibe el mismo que ya está pendiente, sin
// duplicar en el panel del personal.
// The guest's nota, if it comes with an order call. Only ids and quantities are
// trusted from the phone: names and prices are read from the carta here, and
// dishes that are switched off or no longer exist are left out.
async function noteItems(raw: unknown): Promise<TableCallItem[]> {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const wanted = new Map<number, number>();
  for (const line of raw.slice(0, 60)) {
    const id = Number((line as { productId?: unknown })?.productId);
    const qty = Number((line as { qty?: unknown })?.qty);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1) continue;
    wanted.set(id, Math.min(20, (wanted.get(id) ?? 0) + qty));
  }
  if (wanted.size === 0) return [];
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const menuOf = new Map(categories.map((c) => [c.id, c.menu]));
  return products
    .filter((p) => wanted.has(p.id) && p.available && p.price > 0)
    .map((p) => ({
      productId: p.id,
      name: p.name,
      price: p.price,
      qty: wanted.get(p.id)!,
      menu: menuOf.get(p.categoryId) === "drinks" ? ("drinks" as const) : ("food" as const),
    }));
}

// The food lines go to the kitchen as a ticket of their own; drinks stay with the waiter.
async function sendToKitchen(callId: number, tableNumber: number, items: TableCallItem[]) {
  const food = items.filter((it) => it.menu !== "drinks");
  if (food.length === 0) return;
  publish("kitchen_ticket", await createKitchenTicket(callId, tableNumber, food));
}

export async function POST(req: NextRequest) {
  const { tableNumber, lat, lng, accuracy, testPassword, type, items: rawItems } = await req.json();
  const n = Number(tableNumber);
  if (!Number.isInteger(n) || n <= 0) {
    return NextResponse.json({ error: "Número de mesa inválido" }, { status: 400 });
  }
  const callType: TableCallType = type === "bill" ? "bill" : "order";

  // Modo prueba (contraseña de TEST_CALL_PASSWORD): se salta la ubicación
  // Si llega una contraseña y no vale, se dice claramente (antes caía en la
  // comprobación de ubicación y el móvil mostraba un error de ubicación).
  const isTest = testPassword !== undefined;
  if (isTest) {
    const result = checkTestPassword(clientIp(req.headers), testPassword);
    if (result !== "ok") {
      const error =
        result === "locked"
          ? "Demasiados intentos. Espera unos minutos."
          : result === "disabled"
            ? "Modo prueba no configurado en el servidor."
            : "Contraseña de prueba incorrecta";
      return NextResponse.json({ error, code: `test_${result}` }, { status: result === "locked" ? 429 : 401 });
    }
  } else {
    const reading = { lat: Number(lat), lng: Number(lng), accuracy: Number(accuracy) };
    if (!Number.isFinite(reading.lat) || !Number.isFinite(reading.lng)) {
      return NextResponse.json({ error: "Ubicación requerida", code: "location_required" }, { status: 400 });
    }
    if (!isNearVenue(reading)) {
      return NextResponse.json({ error: "Fuera del local", code: "too_far" }, { status: 403 });
    }
  }

  const items = callType === "order" ? await noteItems(rawItems) : [];

  // A call for this table is already waiting: its nota joins that call.
  const joinExisting = async (existing: Awaited<ReturnType<typeof getPendingCallForTable>>) => {
    if (!existing) return null;
    if (items.length === 0) return existing;
    const merged = await addItemsToCall(existing.id, items);
    if (!merged) return existing;
    await sendToKitchen(merged.id, n, items);
    const updated = (await getTableCall(merged.id)) ?? merged;
    publish("table_call_update", updated);
    return updated;
  };

  const existing = await joinExisting(await getPendingCallForTable(n, callType));
  if (existing) {
    return NextResponse.json(existing, { status: 200 });
  }

  try {
    const created = await createTableCall(n, callType, items);
    await sendToKitchen(created.id, n, items);
    const call = (await getTableCall(created.id)) ?? created;
    publish("table_call", call);
    return NextResponse.json(call, { status: 201 });
  } catch (err) {
    // Condición de carrera: dos móviles de la misma mesa avisaron casi a la
    // vez y ambos pasaron la comprobación de arriba. El índice único de la
    // base de datos rechaza el segundo INSERT — lo tratamos igual que si lo
    // hubiéramos detectado antes.
    const code = (err as { code?: string })?.code;
    if (code === "23505") {
      const current = await joinExisting(await getPendingCallForTable(n, callType));
      if (current) return NextResponse.json(current, { status: 200 });
    }
    throw err;
  }
}

export async function GET() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const payload = await verifyToken(token);
  if (!payload || (payload.role !== "admin" && payload.role !== "employee")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  // Comprueba el estado actual en BD (no solo el JWT) para que deshabilitar
  // una cuenta de empleado tenga efecto inmediato, no solo en el próximo login
  const user = await getUserById(payload.userId);
  if (!user || !user.active) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  return NextResponse.json(await getPendingTableCalls());
}
