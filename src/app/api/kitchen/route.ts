import { NextResponse } from "next/server";
import { getKitchenBoard } from "@/lib/storage";
import { currentStaff } from "@/lib/staff";

// The kitchen screen: tickets to cook, and the last ones sent out.
export async function GET() {
  if (!(await currentStaff(["admin", "kitchen"]))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return NextResponse.json(await getKitchenBoard());
}
