import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, roleHomePath, setSessionCookie, verifyPassword } from "@/lib/auth";
import { normalizePhone, type Role } from "@/lib/domain";

const loginSchema = z.object({
  identifier: z.string().min(3, "Enter email or phone"),
  password: z.string().min(4, "Enter password"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    }

    const rawId = parsed.data.identifier.trim();
    const isEmail = rawId.includes("@");
    const phone = isEmail ? "" : normalizePhone(rawId);

    const user = await prisma.user.findFirst({
      where: isEmail ? { email: rawId.toLowerCase() } : { phone },
      include: { gym: { select: { name: true, slug: true } } },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Invalid credentials or inactive account" }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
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
