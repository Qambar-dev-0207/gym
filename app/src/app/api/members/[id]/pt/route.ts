import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextReceiptNumber, requireApiAuth } from "@/lib/auth";
import { todayIST } from "@/lib/dates";

const ptSchema = z.object({
  packName: z.string().trim().min(2).max(80).default("PT · 12 Sessions"),
  totalSessions: z.number().int().min(1).max(100),
  priceRupees: z.number().min(0).max(500000),
  trainerId: z.string().optional().nullable(),
  method: z.enum(["DIRECT_UPI", "CASH"]).default("DIRECT_UPI"),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const member = await prisma.member.findFirst({ where: { id, gymId: session.gymId } });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const body = await req.json();
  const parsed = ptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid PT pack" }, { status: 400 });
  }

  const input = parsed.data;
  if (input.trainerId) {
    const tr = await prisma.user.findFirst({
      where: { id: input.trainerId, gymId: session.gymId, role: "TRAINER" },
    });
    if (!tr) return NextResponse.json({ error: "Trainer not found in this gym" }, { status: 400 });
  }

  const today = todayIST();
  const pricePaise = Math.round(input.priceRupees * 100);

  const created = await prisma.$transaction(async (tx) => {
    const pack = await tx.ptPackage.create({
      data: {
        gymId: session.gymId,
        memberId: member.id,
        trainerId: input.trainerId || member.assignedTrainerId || null,
        packName: input.packName,
        totalSessions: input.totalSessions,
        remainingSessions: input.totalSessions,
        pricePaise,
        status: "ACTIVE",
        purchasedDate: today,
      },
    });

    if (input.trainerId) {
      await tx.member.update({
        where: { id: member.id },
        data: { assignedTrainerId: input.trainerId },
      });
    }

    if (pricePaise > 0) {
      const receiptNumber = await nextReceiptNumber(tx, session.gymId);
      await tx.receipt.create({
        data: {
          gymId: session.gymId,
          memberId: member.id,
          receiptNumber,
          kind: "PT_PACK",
          method: input.method,
          amountPaise: pricePaise,
          referenceNote: `${input.packName} (${input.totalSessions} sessions)`,
          recordedByUserId: session.userId,
          localDate: today,
        },
      });
    }

    return pack;
  });

  return NextResponse.json({ ok: true, ptPackage: created }, { status: 201 });
}
