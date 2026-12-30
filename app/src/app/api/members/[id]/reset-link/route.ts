import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuthToken, requireApiAuth } from "@/lib/auth";
import { buildWaMeUrl, getAppOrigin } from "@/lib/domain";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await context.params;

  const member = await prisma.member.findFirst({
    where: { id, gymId: session.gymId },
    include: { account: true },
  });
  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }
  if (!member.account) {
    return NextResponse.json({ error: "Member has no login account yet. Send an invite link instead." }, { status: 404 });
  }

  const reset = await createAuthToken({
    userId: member.account.id,
    gymId: session.gymId,
    type: "RESET",
    createdByUserId: session.userId,
  });

  await prisma.auditLog.create({
    data: {
      gymId: session.gymId,
      actorUserId: session.userId,
      memberId: member.id,
      action: "MEMBER_RESET_CREATED",
      reason: `Generated password reset link for ${member.fullName}`,
    },
  });

  const origin = getAppOrigin(req);
  const resetUrl = `${origin}/reset/${reset.rawToken}`;
  const first = member.fullName.split(" ")[0];
  const waText =
    member.preferredLang === "hi"
      ? `Hi ${first}, ${session.gymName} password reset link (1 hour valid):\n${resetUrl}`
      : `Hi ${first}, here is your ${session.gymName} password reset link (valid for 1 hour):\n${resetUrl}`;

  return NextResponse.json({
    ok: true,
    resetUrl,
    waUrl: buildWaMeUrl(member.phone, waText),
    expiresAt: reset.expiresAt.toISOString(),
  });
}
