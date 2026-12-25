import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import type { Role } from "./domain";

export const SESSION_COOKIE_NAME = "gymlko_session";
const SESSION_TTL_DAYS = 14;

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateOpaqueToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionContext {
  sessionId: string;
  userId: string;
  gymId: string;
  gymName: string;
  gymSlug: string;
  gymGraceDays: number;
  gymUpiId: string;
  role: Role;
  name: string;
  phone: string;
  email: string | null;
  memberId: string | null;
}

export async function createSession(userId: string, gymId: string): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      gymId,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date, isSecure = false): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    expires: expiresAt,
  });
}

async function readRawSessionToken(): Promise<string | null> {
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function clearSessionCookie(): Promise<void> {
  const raw = await readRawSessionToken();
  if (raw) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(raw) } });
  }
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionContext | null> {
  const raw = await readRawSessionToken();
  if (!raw) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: {
      user: {
        include: { gym: true },
      },
    },
  });

  if (!session || session.expiresAt < new Date() || !session.user.isActive) {
    return null;
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    gymId: session.user.gymId,
    gymName: session.user.gym.name,
    gymSlug: session.user.gym.slug,
    gymGraceDays: session.user.gym.graceDays,
    gymUpiId: session.user.gym.upiId,
    role: session.user.role as Role,
    name: session.user.name,
    phone: session.user.phone,
    email: session.user.email,
    memberId: session.user.memberId,
  };
}

export function roleHomePath(role: Role): string {
  switch (role) {
    case "OWNER":
      return "/owner";
    case "DESK":
      return "/desk";
    case "TRAINER":
      return "/trainer";
    case "MEMBER":
      return "/member";
  }
}

export async function requirePageRole(allowed: Role[]): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!allowed.includes(session.role)) {
    redirect(roleHomePath(session.role));
  }
  return session;
}

export async function requireApiAuth(allowed?: Role[]): Promise<
  | { ok: true; session: SessionContext }
  | { ok: false; response: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (allowed && !allowed.includes(session.role)) {
    return { ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { ok: true, session };
}

export async function nextReceiptNumber(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], gymId: string): Promise<number> {
  const last = await tx.receipt.findFirst({
    where: { gymId },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true },
  });
  return (last?.receiptNumber ?? 100) + 1;
}
