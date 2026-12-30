import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/domain";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

const forgotSchema = z.object({
  identifier: z.string().min(3, "Enter your email or 10-digit phone"),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`forgot:ip:${ip}`, 8, 15 * 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds);
  }

  const body = await req.json();
  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const rawId = parsed.data.identifier.trim();
  const isEmail = rawId.includes("@");
  const phone = isEmail ? "" : normalizePhone(rawId);

  const user = await prisma.user.findFirst({
    where: isEmail ? { email: rawId.toLowerCase() } : { phone },
    select: { id: true, gymId: true, memberId: true, name: true },
  });

  if (user) {
    await prisma.auditLog.create({
      data: {
        gymId: user.gymId,
        actorUserId: user.id,
        memberId: user.memberId,
        action: "AUTH_RESET_REQUESTED",
        reason: `Password reset requested via sign-in screen by ${user.name}`,
      },
    });
  }

  // Always return a neutral message so account existence is never leaked.
  return NextResponse.json({
    ok: true,
    message:
      "If that account exists, ask your gym reception or owner to send you a fresh WhatsApp reset link (valid for 1 hour).",
  });
}
