import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getRecoveryReport } from "@/lib/analytics";

export async function GET(req: Request) {
  // STRICTLY OWNER ONLY — financial & cohort metrics
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const range = Number(url.searchParams.get("range") || "30");
  const report = await getRecoveryReport(auth.session.gymId, range);

  return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
}
