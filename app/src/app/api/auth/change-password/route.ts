import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiAuth, verifyPassword } from "@/lib/auth";

const changeSchema = z.object({
  currentPassword: z.string().min(1, "Enter current password"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = changeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return NextResponse.json({ error: "New password must be different from your current password." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  const revoked = await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: session.userId }, data: { passwordHash: newHash } });
    // Revoke all other logged-in devices while keeping the current session alive.
    const del = await tx.session.deleteMany({
      where: { userId: session.userId, id: { not: session.sessionId } },
    });
    await tx.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        action: "AUTH_PASSWORD_CHANGED",
        reason: `Changed password and signed out ${del.count} other device(s)`,
      },
    });
    return del.count;
  });

  return NextResponse.json({ ok: true, revokedOtherSessions: revoked });
}
