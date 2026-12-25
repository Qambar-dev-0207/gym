import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getGymSnapshot, getTrainerSnapshot } from "@/lib/queries";

export async function GET() {
  const auth = await requireApiAuth(["OWNER", "DESK", "TRAINER"]);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  if (session.role === "TRAINER") {
    const data = await getTrainerSnapshot(session.gymId, session.userId);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  }

  const data = await getGymSnapshot(session.gymId);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
