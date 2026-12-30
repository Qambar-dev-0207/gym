import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuthToken, generateOpaqueToken, hashPassword, requireApiAuth } from "@/lib/auth";
import { buildWaMeUrl, getAppOrigin } from "@/lib/domain";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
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

  let userId = member.account?.id;
  if (!userId) {
    // Check if member email is already claimed by another user
    let safeEmail: string | null = member.email ? member.email.toLowerCase() : null;
    if (safeEmail) {
      const taken = await prisma.user.findUnique({ where: { email: safeEmail } });
      if (taken) safeEmail = null;
    }
    const existingPhone = await prisma.user.findUnique({
      where: { gymId_phone: { gymId: session.gymId, phone: member.phone } },
    });
    if (existingPhone && existingPhone.memberId && existingPhone.memberId !== member.id) {
      return NextResponse.json({ error: "That phone number is already linked to another login account." }, { status: 409 });
    }
    if (existingPhone) {
      const linked = await prisma.user.update({
        where: { id: existingPhone.id },
        data: { memberId: member.id },
      });
      userId = linked.id;
    } else {
      const created = await prisma.user.create({
        data: {
          gymId: session.gymId,
          role: "MEMBER",
          name: member.fullName,
          email: safeEmail,
          phone: member.phone,
          passwordHash: await hashPassword(generateOpaqueToken(32)),
          memberId: member.id,
          isActive: true,
        },
      });
      userId = created.id;
    }
  }

  const invite = await createAuthToken({
    userId,
    gymId: session.gymId,
    type: "INVITE",
    createdByUserId: session.userId,
  });

  await prisma.auditLog.create({
    data: {
      gymId: session.gymId,
      actorUserId: session.userId,
      memberId: member.id,
      action: "MEMBER_INVITE_CREATED",
      reason: `Created Member Pass setup link for ${member.fullName}`,
    },
  });

  const origin = getAppOrigin(req);
  const inviteUrl = `${origin}/setup/${invite.rawToken}`;
  const first = member.fullName.split(" ")[0];
  const waText =
    member.preferredLang === "hi"
      ? `Namaste ${first} ji, ${session.gymName} ka Digital Member Pass ready hai. Is link se password set karke apna live QR pass dekhein:\n${inviteUrl}`
      : `Hi ${first}, your ${session.gymName} digital Member Pass is ready. Set your password using this link to access your live QR pass:\n${inviteUrl}`;

  return NextResponse.json({
    ok: true,
    inviteUrl,
    waUrl: buildWaMeUrl(member.phone, waText),
    expiresAt: invite.expiresAt.toISOString(),
  });
}
