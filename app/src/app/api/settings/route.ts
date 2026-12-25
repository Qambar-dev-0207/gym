import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, requireApiAuth } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const [gym, plans, staff, audits] = await Promise.all([
    prisma.gym.findUniqueOrThrow({ where: { id: session.gymId } }),
    prisma.plan.findMany({ where: { gymId: session.gymId }, orderBy: { durationDays: "asc" } }),
    prisma.user.findMany({
      where: { gymId: session.gymId, role: { in: ["OWNER", "DESK", "TRAINER"] } },
      select: { id: true, name: true, role: true, phone: true, email: true, isActive: true },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    prisma.auditLog.findMany({
      where: { gymId: session.gymId },
      include: { actor: { select: { name: true, role: true } }, member: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  const origin = new URL(req.url).origin;
  const wallUrl = `${origin}/checkin/${gym.slug}?token=${gym.wallQrToken}`;
  const wallQrDataUrl = await QRCode.toDataURL(wallUrl, {
    width: 360,
    margin: 2,
    color: { dark: "#102f2b", light: "#ffffff" },
  });

  return NextResponse.json(
    { gym, plans, staff, audits, wallUrl, wallQrDataUrl },
    { headers: { "Cache-Control": "no-store" } }
  );
}

const patchSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  locality: z.string().trim().min(2).max(80).optional(),
  upiId: z.string().trim().max(100).optional(),
  graceDays: z.number().int().min(0).max(14).optional(),
  rotateWallQr: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = patchSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid settings" }, { status: 400 });
  }

  const { rotateWallQr, ...rest } = parsed.data;
  const updated = await prisma.gym.update({
    where: { id: session.gymId },
    data: {
      ...rest,
      ...(rotateWallQr ? { wallQrToken: `wall_${generateOpaqueToken(12)}` } : {}),
    },
  });

  if (rotateWallQr) {
    await prisma.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        action: "WALL_QR_ROTATE",
        reason: "Owner rotated printed Wall QR poster token",
      },
    });
  }

  return NextResponse.json({ ok: true, gym: updated });
}
