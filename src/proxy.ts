import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";

// The staff panel needs a valid session; everyone else goes to /login.
export async function proxy(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) return NextResponse.redirect(new URL("/login", request.url));
  const payload = await verifyToken(token);
  if (!payload || !["admin", "employee", "kitchen"].includes(payload.role)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
