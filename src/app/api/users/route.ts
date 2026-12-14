import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getUsers, createUser } from "@/lib/storage";
import { verifyToken, hashPassword, generatePassword } from "@/lib/auth";

async function requireAdmin() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload || payload.role !== "admin") return null;
  return payload;
}

// Solo el admin gestiona usuarios. Nunca se expone el hash de la contraseña.
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const users = await getUsers();
  return NextResponse.json(users.map(({ id, username, role, active }) => ({ id, username, role, active })));
}

// Crea cuentas de empleado — la cuenta admin solo se crea una vez, desde /setup.
// La contraseña se genera sola (nadie tiene que inventarse una) y se devuelve
// en texto plano solo esta vez, para que el admin la copie y se la pase al empleado.
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { username, role: rawRole } = await req.json();
  // Staff accounts: waiters (employee) or the kitchen screen (kitchen)
  const role = rawRole === "kitchen" ? "kitchen" : "employee";
  if (!username) {
    return NextResponse.json({ error: "El usuario es obligatorio" }, { status: 400 });
  }

  try {
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    const user = await createUser({ username, passwordHash, role });
    return NextResponse.json({ id: user.id, username: user.username, role: user.role, password }, { status: 201 });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "23505") {
      return NextResponse.json({ error: "Ese nombre de usuario ya existe" }, { status: 409 });
    }
    return NextResponse.json({ error: "Error al crear el usuario" }, { status: 500 });
  }
}
