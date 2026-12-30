import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  }

  const record = await prisma.authToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: { select: { name: true, role: true, email: true } },
      gym: { select: { name: true, status: true } },
    },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return NextResponse.json({ error: "This link has expired or was already used." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    type: record.type,
    gymName: record.gym.name,
    userName: record.user.name,
    role: record.user.role,
    email: record.user.email,
    expiresAt: record.expiresAt.toISOString(),
  });
}
