import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuthToken, requireApiAuth } from "@/lib/auth";
import { buildWaMeUrl, getAppOrigin } from "@/lib/domain";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await context.params;

  const gym = await prisma.gym.findFirst({
    where: { id, isPlatform: false },
    include: {
      users: {
        where: { role: "OWNER" },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  if (!gym || !gym.users[0]) {
    return NextResponse.json({ error: "Gym owner not found" }, { status: 404 });
  }

  const owner = gym.users[0];
  const invite = await createAuthToken({
    userId: owner.id,
    gymId: gym.id,
    type: "INVITE",
    createdByUserId: session.userId,
  });

  await prisma.auditLog.create({
    data: {
      gymId: gym.id,
      actorUserId: session.userId,
      action: "ADMIN_OWNER_INVITE",
      reason: `Generated fresh setup invite for ${owner.email ?? owner.phone}`,
    },
  });

  const origin = getAppOrigin(req);
  const inviteUrl = `${origin}/setup/${invite.rawToken}`;
  const waText = `Namaste ${owner.name.split(" ")[0]} ji, ${gym.name} ke GYM / LKO account ka setup link:\n${inviteUrl}\n(Valid for 7 days.)`;

  return NextResponse.json({
    ok: true,
    ownerName: owner.name,
    ownerEmail: owner.email,
    inviteUrl,
    waUrl: buildWaMeUrl(owner.phone, waText),
    expiresAt: invite.expiresAt.toISOString(),
  });
}
