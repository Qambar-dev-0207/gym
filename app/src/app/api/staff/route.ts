import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiAuth } from "@/lib/auth";
import { normalizePhone } from "@/lib/domain";

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(80),
  role: z.enum(["DESK", "TRAINER"]),
  phone: z.string().min(10),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(4).max(60),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid staff data" }, { status: 400 });
  }

  const phone = normalizePhone(parsed.data.phone);
  if (phone.length !== 10) return NextResponse.json({ error: "Enter a 10-digit phone number" }, { status: 400 });

  const user = await prisma.user.create({
    data: {
      gymId: session.gymId,
      role: parsed.data.role,
      name: parsed.data.name,
      phone,
      email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
      passwordHash: await hashPassword(parsed.data.password),
      isActive: true,
    },
    select: { id: true, name: true, role: true, phone: true, email: true, isActive: true },
  });

  return NextResponse.json({ ok: true, staff: user }, { status: 201 });
}

const toggleSchema = z.object({
  staffId: z.string(),
  isActive: z.boolean(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  if (parsed.data.staffId === session.userId) {
    return NextResponse.json({ error: "Cannot deactivate your own owner account" }, { status: 400 });
  }

  const target = await prisma.user.findFirst({
    where: { id: parsed.data.staffId, gymId: session.gymId, role: { in: ["DESK", "TRAINER"] } },
  });
  if (!target) return NextResponse.json({ error: "Staff member not found" }, { status: 404 });

  await prisma.$transaction([
    prisma.user.update({ where: { id: target.id }, data: { isActive: parsed.data.isActive } }),
    // Revoke active sessions immediately when disabling a staff member mid-shift!
    ...(!parsed.data.isActive ? [prisma.session.deleteMany({ where: { userId: target.id } })] : []),
    prisma.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        action: "STAFF_TOGGLE",
        reason: `${parsed.data.isActive ? "Activated" : "Deactivated & revoked sessions for"} ${target.name} (${target.role})`,
      },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
