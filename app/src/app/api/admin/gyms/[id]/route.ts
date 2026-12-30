import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const patchGymSchema = z.object({
  status: z.enum(["PILOT", "ACTIVE", "SUSPENDED", "CHURNED"]).optional(),
  planTier: z.enum(["PILOT", "STANDARD", "GROWTH"]).optional(),
  monthlyFeeRupees: z.coerce.number().min(0).max(100000).optional(),
  subscriptionEndsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  supportNotes: z.string().max(500).nullable().optional(),
  reason: z.string().max(240).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await context.params;

  const existing = await prisma.gym.findFirst({
    where: { id, isPlatform: false },
  });
  if (!existing) {
    return NextResponse.json({ error: "Gym not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = patchGymSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid update" }, { status: 400 });
  }

  const d = parsed.data;
  const data: {
    status?: string;
    planTier?: string;
    monthlyFeePaise?: number;
    subscriptionEndsAt?: string | null;
    supportNotes?: string | null;
  } = {};

  if (d.status !== undefined) data.status = d.status;
  if (d.planTier !== undefined) data.planTier = d.planTier;
  if (d.monthlyFeeRupees !== undefined) data.monthlyFeePaise = Math.round(d.monthlyFeeRupees * 100);
  if (d.subscriptionEndsAt !== undefined) data.subscriptionEndsAt = d.subscriptionEndsAt;
  if (d.supportNotes !== undefined) data.supportNotes = d.supportNotes?.trim() || null;

  const updated = await prisma.$transaction(async (tx) => {
    const g = await tx.gym.update({
      where: { id: existing.id },
      data,
    });

    // If suspending, immediately revoke active sessions for this gym's users.
    if (d.status === "SUSPENDED" && existing.status !== "SUSPENDED") {
      await tx.session.deleteMany({ where: { gymId: existing.id } });
    }

    await tx.auditLog.create({
      data: {
        gymId: existing.id,
        actorUserId: session.userId,
        action: d.status === "SUSPENDED" ? "ADMIN_SUSPEND_GYM" : "ADMIN_UPDATE_GYM",
        reason: d.reason?.trim() || `Updated gym fields: ${Object.keys(data).join(", ")}`,
        metaJson: JSON.stringify(data),
      },
    });

    return g;
  });

  return NextResponse.json({ ok: true, gym: updated });
}
