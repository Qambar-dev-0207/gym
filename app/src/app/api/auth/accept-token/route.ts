import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword, hashToken, roleHomePath, setSessionCookie } from "@/lib/auth";
import type { Role } from "@/lib/domain";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

const acceptSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`accept-token:ip:${ip}`, 15, 15 * 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds);
  }

  const body = await req.json();
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const tokenHash = hashToken(parsed.data.token);
  const record = await prisma.authToken.findUnique({
    where: { tokenHash },
    include: {
      user: { include: { gym: { select: { status: true } } } },
    },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return NextResponse.json({ error: "This link has expired or was already used." }, { status: 404 });
  }

  if (record.user.role !== "SUPER_ADMIN" && record.user.gym.status === "SUSPENDED") {
    return NextResponse.json({ error: "This gym's subscription is paused. Please contact support." }, { status: 403 });
  }

  const newHash = await hashPassword(parsed.data.password);

  const txResult = await prisma
    .$transaction(async (tx) => {
      const marked = await tx.authToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (marked.count === 0) {
        return "USED" as const;
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: newHash, isActive: true },
      });

      // Always revoke older sessions when setting/resetting password via link.
      await tx.session.deleteMany({ where: { userId: record.userId } });

      await tx.auditLog.create({
        data: {
          gymId: record.gymId,
          actorUserId: record.userId,
          action: record.type === "RESET" ? "AUTH_PASSWORD_RESET" : "AUTH_INVITE_ACCEPTED",
          reason: `Account password set via ${record.type.toLowerCase()} link`,
        },
      });

      return "OK" as const;
    });

  if (txResult === "USED") {
    return NextResponse.json({ error: "This link has already been used." }, { status: 409 });
  }

  const { rawToken, expiresAt } = await createSession(record.userId, record.gymId);
  const proto = req.headers.get("x-forwarded-proto");
  const isSecure = proto === "https" || req.url.startsWith("https://");
  const isMobileClient = req.headers.get("x-client") === "mobile";
  if (!isMobileClient) {
    await setSessionCookie(rawToken, expiresAt, isSecure);
  }

  return NextResponse.json({
    ok: true,
    redirectTo: roleHomePath(record.user.role as Role),
    ...(isMobileClient ? { token: rawToken, expiresAt: expiresAt.toISOString() } : {}),
  });
}
