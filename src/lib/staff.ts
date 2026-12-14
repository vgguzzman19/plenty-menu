import "server-only";
import { cookies } from "next/headers";
import { verifyToken } from "./auth";
import { getUserById } from "./storage";
import type { Role, User } from "./types";

/**
 * The signed-in staff member, if their role is one of `roles`. The account is read
 * from the database (not only the token), so disabling someone takes effect at once.
 */
export async function currentStaff(roles: Role[]): Promise<User | null> {
  const token = (await cookies()).get("token")?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload || !roles.includes(payload.role as Role)) return null;
  const user = await getUserById(payload.userId);
  if (!user || !user.active || !roles.includes(user.role)) return null;
  return user;
}
