import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { todayIST } from "@/lib/dates";
import { computePassState } from "@/lib/domain";
import { buildRotatingQrPayload, ensureMemberQrSecret } from "@/lib/qr";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth(["MEMBER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  if (!session.memberId) {
    return NextResponse.json({ error: "No linked member profile" }, { status: 404 });
  }

  const member = await prisma.member.findFirst({
    where: { id: session.memberId, gymId: session.gymId },
    include: {
      gym: true,
      terms: {
        where: { status: { in: ["ACTIVE", "PAUSED"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member record not found" }, { status: 404 });
  }

  const today = todayIST();
  const pass = computePassState(member.terms[0] ?? null, member.gym.graceDays, today);

  if (!pass.canEnter) {
    return NextResponse.json(
      {
        canEnter: false,
        passState: pass.state,
        payload: null,
        expiresAtMs: null,
        windowSeconds: 60,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const secret = await ensureMemberQrSecret(member.id, member.qrSecret);
  const qr = buildRotatingQrPayload(member.id, secret);

  return NextResponse.json(
    {
      canEnter: true,
      passState: pass.state,
      payload: qr.payload,
      expiresAtMs: qr.expiresAtMs,
      windowSeconds: qr.windowSeconds,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
