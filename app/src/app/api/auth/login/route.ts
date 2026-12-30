import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, roleHomePath, setSessionCookie, verifyPassword } from "@/lib/auth";
import { normalizePhone, type Role } from "@/lib/domain";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

const loginSchema = z.object({
  identifier: z.string().min(3, "Enter email or phone"),
  password: z.string().min(4, "Enter password"),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 15, 15 * 60_000);
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit.retryAfterSeconds, "Too many sign-in attempts. Please wait before trying again.");
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    }

    const rawId = parsed.data.identifier.trim();
    const idLimit = checkRateLimit(`login:id:${rawId.toLowerCase()}`, 10, 15 * 60_000);
    if (!idLimit.allowed) {
      return rateLimitResponse(idLimit.retryAfterSeconds, "Too many sign-in attempts for this account. Please wait a few minutes.");
    }
    const isEmail = rawId.includes("@");
    const phone = isEmail ? "" : normalizePhone(rawId);

    const user = await prisma.user.findFirst({
      where: isEmail ? { email: rawId.toLowerCase() } : { phone },
      include: { gym: { select: { name: true, slug: true, status: true } } },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Invalid credentials or inactive account" }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    if (user.role !== "SUPER_ADMIN" && user.gym.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "This gym's subscription is paused. Please contact GYM / LKO support." },
        { status: 403 }
      );
    }

    const { rawToken, expiresAt } = await createSession(user.id, user.gymId);
    const proto = req.headers.get("x-forwarded-proto");
    const isSecure = proto === "https" || req.url.startsWith("https://");
    const isMobileClient = req.headers.get("x-client") === "mobile";
    if (!isMobileClient) {
      await setSessionCookie(rawToken, expiresAt, isSecure);
    }

    return NextResponse.json({
      ok: true,
      redirectTo: roleHomePath(user.role as Role),
      ...(isMobileClient ? { token: rawToken, expiresAt: expiresAt.toISOString() } : {}),
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        gymName: user.gym.name,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unable to sign in" }, { status: 500 });
  }
}
